"""Tests for client notifications: approved and sent, features built."""

import pytest
from django.urls import reverse
from rest_framework.test import APIClient

from projects.models import Notification, Project
from tests.test_github import REPO, admin, app_settings, client_for, fake_github, key_pair, project  # noqa: F401
from tests.test_progress import deliver, issue_event, webhook_secret  # noqa: F401


def send(admin_user, project_):  # noqa: F811
    return client_for(admin_user).post(reverse("admin-project-send", args=[project_.id]))


@pytest.mark.django_db
def test_the_client_is_told_when_the_team_approves_and_sends(admin, project, fake_github):  # noqa: F811
    send(admin, project)

    [note] = Notification.objects.all()
    assert note.user == project.owner
    assert note.kind == "approved"
    assert note.title == "Our team approved your plan for Bakery website"
    assert "All 3 features" in note.body


@pytest.mark.django_db
def test_no_notification_when_sending_fails(admin, project, fake_github):  # noqa: F811
    fake_github.fail("GET", r"/repos/.+/installation", 404)

    send(admin, project)

    assert not Notification.objects.exists()


@pytest.mark.django_db
def test_the_client_is_told_when_a_feature_is_built(admin, project, fake_github, webhook_secret):  # noqa: F811
    send(admin, project)
    deliver(issue_event(1, "closed"))
    deliver(issue_event(1, "reopened"))  # reopening isn't news

    built = Notification.objects.filter(kind="built")
    assert [n.title for n in built] == ["A feature was built for Bakery website"]
    assert built[0].body == "1 of 3 features are built so far."


@pytest.mark.django_db
def test_people_see_only_their_own_notifications(admin, project, fake_github):  # noqa: F811
    send(admin, project)

    owner = client_for(project.owner).get(reverse("notifications")).json()
    team = client_for(admin).get(reverse("notifications")).json()

    assert owner["unread"] == 1 and len(owner["notifications"]) == 1
    assert owner["notifications"][0]["project_id"] == project.id
    assert team == {"unread": 0, "notifications": []}
    assert APIClient().get(reverse("notifications")).status_code == 401


@pytest.mark.django_db
def test_notifications_can_be_marked_read(admin, project, fake_github):  # noqa: F811
    send(admin, project)
    client = client_for(project.owner)

    assert client.post(reverse("notifications-read")).json() == {"marked": 1}
    body = client.get(reverse("notifications")).json()
    assert body["unread"] == 0 and body["notifications"][0]["read"] is True


@pytest.mark.django_db
def test_deleting_the_project_deletes_its_notifications(admin, project, fake_github):  # noqa: F811
    send(admin, project)

    Project.objects.filter(pk=project.pk).delete()

    assert not Notification.objects.exists()
