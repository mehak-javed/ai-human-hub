"""Tell clients what happened to their project, on their dashboard.

A failure here is logged and never undoes the action that caused it.
"""

import logging

from django.db import transaction

from .models import Notification, Project

logger = logging.getLogger(__name__)


def notify(project: Project, kind: str, title: str, body: str = "") -> None:
    try:
        with transaction.atomic():
            Notification.objects.create(user_id=project.owner_id, project=project, kind=kind, title=title[:160], body=body[:300])
    except Exception:  # noqa: BLE001 - see the module docstring
        logger.exception("Could not notify the owner of project %s", project.pk)


def approved_and_sent(project: Project, features: int) -> None:
    notify(
        project,
        Notification.Kind.APPROVED,
        f"Our team approved your plan for {project.name}",
        f"All {features} features are now with our developers. You'll see each one ticked off here as it's built.",
    )


def features_built(project: Project, count: int) -> None:
    if count <= 0:
        return
    stories = project.stories.exclude(github_issue_number=None)
    done, total = stories.filter(github_issue_closed=True).count(), stories.count()
    notify(
        project,
        Notification.Kind.BUILT,
        f"{'A feature was' if count == 1 else f'{count} features were'} built for {project.name}",
        f"{done} of {total} features are built so far.",
    )
