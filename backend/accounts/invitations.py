"""Invite a client by email through Clerk (A1).

With sign-up set to "Restricted" in Clerk, an invitation is the only way in.
Clerk emails the link, which opens our own /sign-up page; the person signs
up there and our API creates their user (role: client) on the first
request, as for anyone.
"""

import logging
from dataclasses import dataclass
from datetime import UTC, datetime

from clerk_backend_api import Clerk
from clerk_backend_api.models import ClerkErrors, SDKError
from django.conf import settings

logger = logging.getLogger(__name__)

CLERK_TIMEOUT_MS = 8000
# Clerk's links expire; a week is long enough for a busy client.
EXPIRES_IN_DAYS = 7


class InvitationError(Exception):
    """Clerk refused or couldn't be reached; the message is safe to show the team."""


@dataclass(frozen=True)
class Invitation:
    id: str
    email: str
    status: str
    created_at: datetime
    expires_at: datetime | None


def from_clerk(invitation) -> Invitation:
    def when(ms):
        return datetime.fromtimestamp(ms / 1000, tz=UTC) if ms else None

    return Invitation(
        id=invitation.id,
        email=invitation.email_address,
        status=str(getattr(invitation.status, "value", invitation.status)),
        created_at=when(invitation.created_at),
        expires_at=when(getattr(invitation, "expires_at", None)),
    )


def clerk_client() -> Clerk:
    return Clerk(bearer_auth=settings.CLERK_SECRET_KEY, timeout_ms=CLERK_TIMEOUT_MS)


def explain(exc: Exception) -> InvitationError:
    if isinstance(exc, ClerkErrors) and exc.data.errors:
        first = exc.data.errors[0]
        return InvitationError(first.long_message or first.message)
    logger.warning("Clerk invitation call failed: %s", type(exc).__name__)
    return InvitationError("Clerk couldn't be reached. Please try again in a minute.")


def invite(email: str) -> Invitation:
    try:
        with clerk_client() as clerk:
            created = clerk.invitations.create(
                request={
                    "email_address": email,
                    # Read by nobody yet: every new user starts as a client.
                    "public_metadata": {"role": "client"},
                    "notify": True,
                    "expires_in_days": EXPIRES_IN_DAYS,
                    # Our own sign-up page, so the client never sees Clerk's
                    # developer pages (seen live with no redirect set).
                    "redirect_url": f"{settings.FRONTEND_URL}/sign-up",
                }
            )
    except (ClerkErrors, SDKError, OSError) as exc:
        raise explain(exc) from exc
    return from_clerk(created)


def pending() -> list[Invitation]:
    try:
        with clerk_client() as clerk:
            found = clerk.invitations.list(status="pending", limit=100)
    except (ClerkErrors, SDKError, OSError) as exc:
        raise explain(exc) from exc
    return [from_clerk(i) for i in found]


def revoke(invitation_id: str) -> None:
    try:
        with clerk_client() as clerk:
            clerk.invitations.revoke(invitation_id=invitation_id)
    except (ClerkErrors, SDKError, OSError) as exc:
        raise explain(exc) from exc
