"""Tests for requests saved while the AI is busy, and finishing them later (N3)."""

import pytest
from django.contrib.auth import get_user_model
from django.core.cache import cache
from django.core.management import call_command
from django.urls import reverse
from django.utils import timezone
from rest_framework.test import APIClient

from projects import ai_jobs, ai_queue
from projects.models import CONSENT_VERSION, AIJob, AuditEvent, Project, Transcript, UserStory
from projects.stories import GeneratedStories, StoryDraft, StoryGenerationError

User = get_user_model()

TOKEN = "test-queue-token"
DRAFT = StoryDraft(role="customer", goal="order a cake", reason="it saves time", acceptance_criteria=["It works"], priority="must")


@pytest.fixture(autouse=True)
def clear_throttle_history():
    cache.clear()


@pytest.fixture
def alice():
    return User.objects.create(username="alice", clerk_id="user_alice")


def make_project(owner, status=Project.Status.INTERVIEWING):
    project = Project.objects.create(
        owner=owner,
        name="Bakery website",
        project_type="website",
        status=status,
        consent_given_at=timezone.now(),
        consent_version=CONSENT_VERSION,
    )
    Transcript.objects.create(project=project, text="I sell cakes.", provider="groq")
    return project


def client_for(user):
    client = APIClient()
    client.force_authenticate(user=user)
    return client


class AI:
    """A fake story writer that is busy until switched on."""

    def __init__(self):
        self.busy = True
        self.calls = []

    def __call__(self, *args, **kwargs):
        self.calls.append(kwargs)
        if self.busy:
            raise StoryGenerationError("every provider is over its limit")
        return GeneratedStories(stories=[DRAFT], provider="groq")


@pytest.fixture
def ai(monkeypatch):
    fake = AI()
    monkeypatch.setattr(ai_jobs, "generate_stories", fake)
    return fake


def write_stories(user, project):
    return client_for(user).post(reverse("project-stories", args=[project.id]))


# --- Saving the request ------------------------------------------------------------


@pytest.mark.django_db
def test_a_busy_ai_saves_the_request_and_tells_the_client(alice, ai):
    project = make_project(alice)

    response = write_stories(alice, project)

    assert response.status_code == 202
    assert response.json() == {"queued": True, "detail": ai_queue.BUSY_MESSAGE}
    detail = client_for(alice).get(reverse("project-detail", args=[project.id])).json()
    assert detail["waiting_for_ai"] == ["Writing your stories"]
    assert AuditEvent.objects.filter(project=project, action="ai_queued").exists()


@pytest.mark.django_db
def test_asking_again_keeps_one_request(alice, ai):
    project = make_project(alice)

    write_stories(alice, project)
    write_stories(alice, project)

    assert AIJob.objects.count() == 1


@pytest.mark.django_db
def test_a_saved_note_is_masked(alice, ai):
    project = make_project(alice, status=Project.Status.AWAITING_CLIENT)
    UserStory.objects.create(
        project=project, role="customer", goal="order", reason="r", acceptance_criteria=["a"], priority="must", position=0
    )

    client_for(alice).post(
        reverse("project-revise-stories", args=[project.id]), {"note": "my manager Sam Lee wants a gift card"}, format="json"
    )

    assert "Sam" not in AIJob.objects.get().masked_note


# --- Finishing it later ------------------------------------------------------------


@pytest.mark.django_db
def test_the_request_is_finished_once_the_ai_is_free(alice, ai):
    project = make_project(alice)
    write_stories(alice, project)

    ai.busy = False
    counts = ai_queue.process_queue()

    assert counts["done"] == 1
    project.refresh_from_db()
    assert project.status == Project.Status.AWAITING_CLIENT
    assert project.stories.count() == 1
    job = AIJob.objects.get()
    assert (job.status, job.attempts) == ("done", 1)
    assert list(AuditEvent.objects.filter(project=project).values_list("action", flat=True).order_by("id")) == [
        "ai_queued",
        "stories_written",
    ]


@pytest.mark.django_db
def test_while_still_busy_the_queue_stops_after_one_try(alice, ai):
    for _ in range(3):
        write_stories(alice, make_project(alice))
    calls_before = len(ai.calls)

    counts = ai_queue.process_queue()

    # One try told us the AI is still busy; the others weren't spent.
    assert counts == {"done": 0, "cancelled": 0, "still_busy": 1, "failed": 0}
    assert len(ai.calls) == calls_before + 1
    assert sorted(AIJob.objects.values_list("attempts", flat=True)) == [0, 0, 1]


@pytest.mark.django_db
def test_requests_the_project_no_longer_needs_are_cancelled(alice, ai):
    project = make_project(alice)
    write_stories(alice, project)
    # Meanwhile the stories were written another way.
    Project.objects.filter(pk=project.pk).update(status=Project.Status.AWAITING_CLIENT)
    calls_before = len(ai.calls)

    counts = ai_queue.process_queue()

    assert counts["cancelled"] == 1
    assert AIJob.objects.get().status == "cancelled"
    # No AI call was spent on it.
    assert len(ai.calls) == calls_before


@pytest.mark.django_db
def test_the_queue_gives_up_after_about_two_days(alice, ai):
    project = make_project(alice)
    write_stories(alice, project)
    AIJob.objects.update(attempts=ai_queue.MAX_ATTEMPTS - 1)

    counts = ai_queue.process_queue()

    assert counts["failed"] == 1
    assert AIJob.objects.get().status == "failed"
    assert AuditEvent.objects.filter(project=project, action="ai_queue_gave_up").exists()


@pytest.mark.django_db
def test_the_command_runs_the_queue(alice, ai, capsys):
    write_stories(alice, make_project(alice))
    ai.busy = False

    call_command("process_ai_queue")

    assert "done: 1" in capsys.readouterr().out


# --- The scheduled call ------------------------------------------------------------


def call_queue(token=None):
    headers = {"HTTP_AUTHORIZATION": f"Bearer {token}"} if token else {}
    return APIClient().post(reverse("ai-queue"), **headers)


@pytest.mark.django_db
def test_the_scheduled_call_needs_the_token(settings):
    settings.AI_QUEUE_TOKEN = ""
    assert call_queue(TOKEN).status_code == 503

    settings.AI_QUEUE_TOKEN = TOKEN
    assert call_queue().status_code == 401
    assert call_queue("wrong").status_code == 401
    assert APIClient().get(reverse("ai-queue")).status_code == 405


@pytest.mark.django_db
def test_the_scheduled_call_finishes_waiting_requests(alice, ai, settings):
    settings.AI_QUEUE_TOKEN = TOKEN
    write_stories(alice, make_project(alice))
    ai.busy = False

    response = call_queue(TOKEN)

    assert response.status_code == 200
    assert response.json()["done"] == 1
