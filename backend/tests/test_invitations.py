"""Tests for inviting clients through Clerk (A1). Clerk is replaced with a fake."""

from types import SimpleNamespace

import httpx
import pytest
from clerk_backend_api.models import ClerkError, ClerkErrors, ClerkErrorsData
from django.contrib.auth import get_user_model
from django.urls import reverse
from rest_framework.test import APIClient

from accounts import invitations

User = get_user_model()
NOW_MS = 1_795_000_000_000


@pytest.fixture
def admin():
    return User.objects.create(username="admin", clerk_id="user_admin", role=User.Role.ADMIN)


@pytest.fixture
def alice():
    return User.objects.create(username="alice", clerk_id="user_alice")


class FakeClerk:
    """Just enough of the Clerk SDK's invitations API, kept in memory."""

    def __init__(self):
        self.created: list[dict] = []
        self.revoked: list[str] = []
        self.refuse_with: str | None = None
        self.invitations = self

    def __enter__(self):
        return self

    def __exit__(self, *exc):
        return False

    def invitation(self, number, email):
        return SimpleNamespace(
            id=f"inv_{number}", email_address=email, status="pending", created_at=NOW_MS, expires_at=NOW_MS + 7 * 86_400_000
        )

    def create(self, request):
        if self.refuse_with:
            error = ClerkError(message="duplicate", long_message=self.refuse_with, code="duplicate_record")
            raise ClerkErrors(data=ClerkErrorsData(errors=[error]), raw_response=httpx.Response(422))
        self.created.append(request)
        return self.invitation(len(self.created), request["email_address"])

    def list(self, status, limit):
        assert status == "pending"
        return [self.invitation(n, r["email_address"]) for n, r in enumerate(self.created, 1)]

    def revoke(self, invitation_id):
        self.revoked.append(invitation_id)


@pytest.fixture
def clerk(monkeypatch):
    fake = FakeClerk()
    monkeypatch.setattr(invitations, "clerk_client", lambda: fake)
    return fake


def client_for(user):
    client = APIClient()
    client.force_authenticate(user=user)
    return client


@pytest.mark.django_db
def test_the_team_invites_a_client_by_email(admin, clerk, settings):
    settings.FRONTEND_URL = "https://ai-human-hub.vercel.app"
    response = client_for(admin).post(reverse("admin-invitations"), {"email": " Sam@Example.com "}, format="json")

    assert response.status_code == 201
    assert response.json()["email"] == "sam@example.com"
    [sent] = clerk.created
    assert sent["email_address"] == "sam@example.com"
    # Clerk sends the email, the link lasts a week, and they join as a client.
    assert sent["notify"] is True
    assert sent["expires_in_days"] == 7
    assert sent["public_metadata"] == {"role": "client"}
    # The link opens our own sign-up page, never Clerk's.
    assert sent["redirect_url"] == "https://ai-human-hub.vercel.app/sign-up"


@pytest.mark.django_db
def test_waiting_invitations_are_listed(admin, clerk):
    client_for(admin).post(reverse("admin-invitations"), {"email": "sam@example.com"}, format="json")

    body = client_for(admin).get(reverse("admin-invitations")).json()

    [only] = body["invitations"]
    assert (only["id"], only["email"], only["status"]) == ("inv_1", "sam@example.com", "pending")
    assert only["expires_at"] > only["created_at"]


@pytest.mark.django_db
def test_an_invitation_can_be_revoked(admin, clerk):
    response = client_for(admin).post(reverse("admin-invitation-revoke", args=["inv_1"]))

    assert response.status_code == 204
    assert clerk.revoked == ["inv_1"]


@pytest.mark.django_db
def test_clerks_reason_is_shown_when_it_refuses(admin, clerk):
    clerk.refuse_with = "There's already a pending invitation for this email address."

    response = client_for(admin).post(reverse("admin-invitations"), {"email": "sam@example.com"}, format="json")

    assert response.status_code == 400
    assert response.json()["detail"] == "There's already a pending invitation for this email address."


@pytest.mark.django_db
def test_clerk_being_down_is_explained(admin, monkeypatch):
    def down():
        raise OSError("network unreachable")

    monkeypatch.setattr(invitations, "clerk_client", down)

    response = client_for(admin).get(reverse("admin-invitations"))

    assert response.status_code == 400
    assert "couldn't be reached" in response.json()["detail"]


@pytest.mark.django_db
def test_a_bad_email_is_refused_before_clerk(admin, clerk):
    response = client_for(admin).post(reverse("admin-invitations"), {"email": "not-an-email"}, format="json")

    assert response.status_code == 400
    assert clerk.created == []


@pytest.mark.django_db
def test_only_the_team_can_invite(alice, clerk):
    assert client_for(alice).post(reverse("admin-invitations"), {"email": "x@example.com"}, format="json").status_code == 403
    assert client_for(alice).get(reverse("admin-invitations")).status_code == 403
    assert client_for(alice).post(reverse("admin-invitation-revoke", args=["inv_1"])).status_code == 403
    assert APIClient().get(reverse("admin-invitations")).status_code == 401
    assert clerk.created == [] and clerk.revoked == []
