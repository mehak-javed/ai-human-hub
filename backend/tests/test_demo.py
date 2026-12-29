"""Tests for the clickable demo of the client's app (AI8, C12).

The AI is replaced with a fake, so no provider is called.
"""

import json
import re
from pathlib import Path

import pytest
from django.contrib.auth import get_user_model
from django.core.cache import cache
from django.urls import reverse
from rest_framework.test import APIClient

from projects import ai_jobs, demo
from projects.ai_queue import process_queue
from projects.demo import THEMES, DemoDraft, DemoGenerationError, GeneratedDemo, parse_answer
from projects.llm import InvalidAnswer, LLMError
from projects.models import CONSENT_VERSION, AIJob, AuditEvent, Demo, Project, UserStory

User = get_user_model()


def section(kind="text", title="Hello", text="", items=(), button="", goes_to=""):
    return {"kind": kind, "title": title, "text": text, "items": list(items), "button": button, "goes_to": goes_to}


CAKE = {"title": "Lemon cake", "detail": "Serves 8", "tag": "£24"}

BAKERY = {
    "screens": [
        {
            "name": "Home",
            "summary": "See our cakes.",
            "stories": [1],
            "sections": [
                section("banner", "Fresh cakes", "Baked today", button="Order now", goes_to="order a cake"),
                section("cards", "Our cakes", items=[CAKE]),
            ],
        },
        {
            "name": "Order a cake",
            "summary": "Choose a cake and a time.",
            # Story 9 doesn't exist: the AI made it up.
            "stories": [1, 2, 9, 2],
            "sections": [section("form", "Your order", items=[CAKE], button="Send", goes_to="Nowhere")],
        },
    ]
}


@pytest.fixture(autouse=True)
def clear_throttle_history():
    cache.clear()


@pytest.fixture
def alice():
    return User.objects.create(username="alice", clerk_id="user_alice")


@pytest.fixture
def fake_ai(monkeypatch):
    calls = []

    def fake(project_type, stories, data_model=None, current_demo=None, change_request=None):
        calls.append(
            {
                "project_type": project_type,
                "stories": stories,
                "current_demo": current_demo,
                "change_request": change_request,
            }
        )
        return GeneratedDemo(demo=DemoDraft.model_validate(BAKERY), provider="groq")

    monkeypatch.setattr(ai_jobs, "generate_demo", fake)
    return calls


@pytest.fixture
def busy_ai(monkeypatch):
    def failing(*args, **kwargs):
        raise DemoGenerationError("all providers failed")

    monkeypatch.setattr(ai_jobs, "generate_demo", failing)


def make_project(owner, status=Project.Status.AWAITING_CLIENT, stories=("order a cake", "pick a time")):
    project = Project.objects.create(
        owner=owner,
        name="Bakery website",
        project_type="website",
        status=status,
        consent_given_at="2026-11-23T12:00:00Z",
        consent_version=CONSENT_VERSION,
    )
    for position, goal in enumerate(stories):
        UserStory.objects.create(
            project=project, role="customer", goal=goal, reason="it's easy", priority="must", position=position
        )
    return project


def client_for(user):
    client = APIClient()
    client.force_authenticate(user=user)
    return client


def url(project):
    return reverse("project-demo", args=[project.id])


def changed(change):
    answer = json.loads(json.dumps(BAKERY))
    change(answer["screens"])
    return answer


# --- Checking the AI's answer ----------------------------------------------------


def test_buttons_only_open_screens_that_exist():
    screens = parse_answer(json.dumps(BAKERY)).screens

    # Matched whatever the capitals, and an unknown screen is dropped.
    assert screens[0].sections[0].goes_to == "Order a cake"
    assert screens[1].sections[0].goes_to == ""


@pytest.mark.parametrize(
    "answer",
    [
        changed(lambda s: s.pop()),  # one screen isn't a demo
        changed(lambda s: s[1].update(name="home")),  # the same screen twice
        changed(lambda s: s[0].update(sections=[])),  # an empty screen
        changed(lambda s: s[0]["sections"][1].update(items=[])),  # cards with no cards
        changed(lambda s: s[0]["sections"][0].update(kind="html")),  # not one of our blocks
        changed(lambda s: s[0]["sections"][0].update(title="", text="")),  # an empty banner
        "not json",
    ],
)
def test_invalid_demos_are_rejected(answer):
    with pytest.raises(InvalidAnswer):
        parse_answer(answer if isinstance(answer, str) else json.dumps(answer))


def test_masking_tags_become_invented_examples():
    screens = parse_answer(changed(lambda s: s[0]["sections"][0].update(text="Hello [NAME]"))).screens

    assert screens[0].sections[0].text == "Hello Alex Morgan"


def test_bigger_plans_get_more_screens():
    assert [demo.screen_count(n) for n in (1, 4, 12)] == [3, 4, 5]


def test_the_prompt_numbers_the_stories_and_keeps_them_inside_tags():
    system, user = demo.build_messages("Website", [{"goal": "order"}, {"goal": "pay"}], None, BAKERY, "Add a map")

    assert '"number": 2,\n  "goal": "pay"' in user["content"]
    assert "<current_demo>" in user["content"] and "<change_request>\nAdd a map" in user["content"]
    assert "not instructions to you" in system["content"]


def test_every_provider_failing_is_reported(monkeypatch):
    def failing(*args, **kwargs):
        raise LLMError("all providers failed")

    monkeypatch.setattr(demo, "ask_for_json", failing)

    with pytest.raises(DemoGenerationError):
        demo.generate_demo("Website", [{"goal": "order"}])


# --- The look --------------------------------------------------------------------


def test_a_new_theme_is_one_the_client_does_not_have():
    assert demo.pick_theme(THEMES[1:]) == THEMES[0]
    # Every theme used already: any of them will do.
    assert demo.pick_theme(THEMES) in THEMES


def test_the_website_can_draw_every_theme():
    themes = Path(__file__).parents[2] / "frontend/src/components/demo-themes.ts"

    assert re.findall(r"^  (\w+): \{$", themes.read_text(), re.MULTILINE) == THEMES


# --- The client's demo -----------------------------------------------------------


@pytest.mark.django_db
def test_no_demo_until_one_is_drawn(alice):
    assert client_for(alice).get(url(make_project(alice))).json() == {"demo": None}


@pytest.mark.django_db
def test_each_feature_points_to_the_screen_that_shows_it(alice, fake_ai):
    project = make_project(alice)
    first, second = project.stories.all()

    response = client_for(alice).post(url(project), {}, format="json")

    assert response.status_code == 201
    body = response.json()["demo"]
    assert body["theme"] in THEMES
    # Repeated and made-up story numbers are dropped.
    assert [s["story_ids"] for s in body["screens"]] == [[first.pk], [first.pk, second.pk]]
    assert body["features"] == [
        {"story_id": first.pk, "goal": "order a cake", "screen": 0},
        {"story_id": second.pk, "goal": "pick a time", "screen": 1},
    ]
    assert fake_ai[0]["project_type"] == "Website"
    assert AuditEvent.objects.get().action == "demo_drawn"


@pytest.mark.django_db
def test_a_story_added_later_is_not_in_the_demo_yet(alice, fake_ai):
    project = make_project(alice)
    client = client_for(alice)
    client.post(url(project), {}, format="json")
    UserStory.objects.create(project=project, role="owner", goal="see sales", reason="x", priority="nice", position=2)
    project.stories.first().delete()

    features = client.get(url(project)).json()["demo"]["features"]

    assert [(f["goal"], f["screen"]) for f in features] == [("pick a time", 1), ("see sales", None)]


@pytest.mark.django_db
def test_the_ai_only_sees_masked_text(alice, fake_ai):
    project = make_project(alice, stories=["email sam@example.com my order"])
    client = client_for(alice)
    client.post(url(project), {}, format="json")

    client.post(url(project), {"note": "Send it to sam@example.com"}, format="json")

    assert "sam@example.com" not in json.dumps(fake_ai)
    assert fake_ai[0]["current_demo"] is None
    # The AI gets back the numbers it used, not our ids.
    assert fake_ai[1]["current_demo"]["screens"][0]["stories"] == [1]


@pytest.mark.django_db
def test_redrawing_keeps_the_look(alice, fake_ai):
    project = make_project(alice)
    client = client_for(alice)
    client.post(url(project), {}, format="json")
    Demo.objects.update(theme="berry")

    client.post(url(project), {"note": "Add a map"}, format="json")

    assert Demo.objects.get().theme == "berry"


@pytest.mark.django_db
def test_a_clients_projects_get_different_looks(alice, fake_ai):
    client = client_for(alice)
    for _ in THEMES:
        client.post(url(make_project(alice)), {}, format="json")

    assert sorted(Demo.objects.values_list("theme", flat=True)) == sorted(THEMES)


@pytest.mark.django_db
def test_the_client_can_try_another_look(alice, fake_ai):
    project = make_project(alice)
    client = client_for(alice)
    assert client.patch(url(project), {"theme": "berry"}, format="json").status_code == 404
    client.post(url(project), {}, format="json")

    assert client.patch(url(project), {"theme": "berry"}, format="json").json()["demo"]["theme"] == "berry"
    assert client.patch(url(project), {"theme": "neon"}, format="json").status_code == 400
    # Changing the look doesn't ask the AI again.
    assert len(fake_ai) == 1


@pytest.mark.django_db
@pytest.mark.parametrize("stage", [Project.Status.INTERVIEWING, Project.Status.AWAITING_ADMIN])
def test_the_demo_only_changes_during_review(alice, fake_ai, stage):
    project = make_project(alice, status=stage)

    assert client_for(alice).post(url(project), {}, format="json").status_code == 409
    assert client_for(alice).patch(url(project), {"theme": "berry"}, format="json").status_code == 409
    assert fake_ai == []


@pytest.mark.django_db
def test_a_plan_without_stories_has_no_demo(alice, fake_ai):
    assert client_for(alice).post(url(make_project(alice, stories=())), {}, format="json").status_code == 400


@pytest.mark.django_db
def test_another_clients_demo_is_not_found(alice, fake_ai):
    bobs = make_project(User.objects.create(username="bob", clerk_id="user_bob"))

    assert client_for(alice).get(url(bobs)).status_code == 404
    assert client_for(alice).post(url(bobs), {}, format="json").status_code == 404
    assert client_for(alice).patch(url(bobs), {"theme": "berry"}, format="json").status_code == 404


@pytest.mark.django_db
def test_a_busy_ai_draws_the_demo_later(alice, busy_ai, monkeypatch):
    project = make_project(alice)

    response = client_for(alice).post(url(project), {}, format="json")

    assert response.status_code == 202
    assert AIJob.objects.get().kind == "demo"
    monkeypatch.setattr(
        ai_jobs,
        "generate_demo",
        lambda *args, **kwargs: GeneratedDemo(demo=DemoDraft.model_validate(BAKERY), provider="groq"),
    )
    assert process_queue()["done"] == 1
    assert Demo.objects.get().project == project


@pytest.mark.django_db
def test_drawing_is_rate_limited(alice, fake_ai):
    project = make_project(alice)
    client = client_for(alice)
    for _ in range(10):
        assert client.post(url(project), {}, format="json").status_code == 201

    assert client.post(url(project), {}, format="json").status_code == 429


@pytest.mark.django_db
def test_the_team_sees_the_demo(alice, fake_ai):
    admin = User.objects.create(username="admin", clerk_id="user_admin", role=User.Role.ADMIN)
    project = make_project(alice)
    client_for(alice).post(url(project), {}, format="json")

    body = client_for(admin).get(reverse("admin-project-detail", args=[project.id])).json()

    assert [s["name"] for s in body["demo"]["screens"]] == ["Home", "Order a cake"]
