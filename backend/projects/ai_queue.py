"""Requests saved for later when the AI is busy, and the processor (N3).

When every provider fails (usually a free daily limit), the request is saved
as an `AIJob` and the client is told we'll finish it. A scheduled call runs
`process_queue()` every 15 minutes: oldest jobs first, stopping as soon as
the AI is still busy, so waiting jobs don't burn the next day's quota.
"""

import logging
import time

from django.db import IntegrityError, transaction
from django.utils import timezone

from . import ai_jobs
from .audit import Action, Actor, record
from .models import AIJob, Project

logger = logging.getLogger(__name__)

# About two days of tries at one every 15 minutes, then we stop.
MAX_ATTEMPTS = 192
# Stay well inside gunicorn's 120-second timeout: one AI job can take ~100 s
# in the worst case, so a second job starts only if plenty of time is left.
TIME_BUDGET_SECONDS = 20

BUSY_MESSAGE = (
    "Busy today: our AI has reached its free limit for now. We've saved your request "
    "and will finish it automatically. Check back here later."
)


def enqueue(project: Project, kind: str, masked_note: str = "") -> AIJob:
    """Save a request for later. Asking again while one waits updates its note."""
    try:
        with transaction.atomic():
            job = AIJob.objects.create(project=project, kind=kind, masked_note=masked_note)
    except IntegrityError:
        job = AIJob.objects.get(project=project, kind=kind, status=AIJob.Status.QUEUED)
        if masked_note:
            job.masked_note = masked_note
            job.save(update_fields=["masked_note"])
        return job
    record(project, Action.AI_QUEUED, Actor.AI, job.get_kind_display())
    return job


def still_needed(job: AIJob) -> bool:
    """A job only makes sense in the stage it was asked for."""
    project = job.project
    if job.kind == AIJob.Kind.QUESTIONS:
        return project.status == Project.Status.INTERVIEWING and not project.questions.exists()
    if job.kind == AIJob.Kind.STORIES:
        return project.status == Project.Status.INTERVIEWING
    if job.kind == AIJob.Kind.DEMO and not project.stories.exists():
        return False
    return project.status == Project.Status.AWAITING_CLIENT


def run(job: AIJob) -> None:
    project = job.project
    if job.kind == AIJob.Kind.QUESTIONS:
        ai_jobs.ask_questions(project)
    elif job.kind in (AIJob.Kind.STORIES, AIJob.Kind.REVISE_STORIES):
        ai_jobs.write_stories(project, job.masked_note)
    elif job.kind == AIJob.Kind.DEMO:
        ai_jobs.draw_demo(project, job.masked_note)
    else:
        ai_jobs.write_data_model(project, job.masked_note)


def finish(job: AIJob, status: str) -> None:
    job.status = status
    job.finished_at = timezone.now()
    job.save(update_fields=["status", "finished_at", "attempts", "last_tried_at"])


def process_queue(time_budget: float = TIME_BUDGET_SECONDS) -> dict[str, int]:
    """Run waiting jobs, oldest first. Returns what happened, for the caller's log."""
    started = time.monotonic()
    counts = {"done": 0, "cancelled": 0, "still_busy": 0, "failed": 0}
    for job in AIJob.objects.filter(status=AIJob.Status.QUEUED).select_related("project"):
        if time.monotonic() - started > time_budget:
            break
        if not still_needed(job):
            finish(job, AIJob.Status.CANCELLED)
            counts["cancelled"] += 1
            continue

        job.attempts += 1
        job.last_tried_at = timezone.now()
        try:
            run(job)
        except ai_jobs.AIBusy:
            if job.attempts >= MAX_ATTEMPTS:
                finish(job, AIJob.Status.FAILED)
                record(job.project, Action.AI_QUEUE_GAVE_UP, Actor.AI, f"{job.get_kind_display()} after {job.attempts} tries")
                counts["failed"] += 1
                continue
            job.save(update_fields=["attempts", "last_tried_at"])
            counts["still_busy"] += 1
            # Still busy: the rest would fail too, and each try spends quota.
            break
        finish(job, AIJob.Status.DONE)
        counts["done"] += 1
    logger.info("AI queue: %s", counts)
    return counts
