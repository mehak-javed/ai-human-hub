from django.conf import settings
from django.db import models
from django.utils import timezone

from .masking import mask_personal_data
from .questions import TOPICS

# The version of the recording notice the client agreed to (C2). Change it
# whenever the notice text in the frontend changes, so we always know exactly
# which wording each client accepted.
CONSENT_VERSION = "2026-12-01"


class Project(models.Model):
    """A client's project brief, from interview to GitHub issues."""

    class Type(models.TextChoices):
        WEBSITE = "website", "Website"
        APP = "app", "App"
        DASHBOARD = "dashboard", "Dashboard"
        OTHER = "other", "Other"

    class Status(models.TextChoices):
        INTERVIEWING = "interviewing", "Interviewing"
        AWAITING_CLIENT = "awaiting_client", "Awaiting client"
        AWAITING_ADMIN = "awaiting_admin", "Awaiting admin"
        SENT_TO_GITHUB = "sent_to_github", "Sent to GitHub"

    owner = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="projects",
    )
    name = models.CharField(max_length=120)
    project_type = models.CharField(max_length=16, choices=Type.choices)
    status = models.CharField(max_length=16, choices=Status.choices, default=Status.INTERVIEWING)
    consent_given_at = models.DateTimeField()
    consent_version = models.CharField(max_length=20)
    # When the client approved their stories (C9); they are locked from then on.
    approved_at = models.DateTimeField(null=True, blank=True)
    # The client's private repository, as "owner/name" (A6).
    github_repo = models.CharField(max_length=140, blank=True)
    sent_to_github_at = models.DateTimeField(null=True, blank=True)
    # When issue states were last read from GitHub (G4); webhooks keep them
    # current in between.
    github_synced_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-created_at"]

    def __str__(self) -> str:
        return self.name


class Transcript(models.Model):
    """The text of one voice recording (C4, AI1).

    There is deliberately no field for the audio itself (P1): only the text
    is ever stored. `masked_text` is the same text with personal data hidden
    (AI2); it is the only version ever sent to an AI model.
    """

    project = models.ForeignKey(Project, on_delete=models.CASCADE, related_name="transcripts")
    text = models.TextField()
    masked_text = models.TextField(editable=False)
    provider = models.CharField(max_length=20)
    duration_seconds = models.FloatField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["created_at"]

    def __str__(self) -> str:
        return f"Transcript {self.pk} for {self.project}"

    def save(self, *args, **kwargs):
        # Always recomputed, so the masked copy can never fall out of step.
        self.masked_text = mask_personal_data(self.text)
        super().save(*args, **kwargs)


class UserStory(models.Model):
    """One user story, drafted by the AI (AI4) and reviewed by the client (C8).

    "As a [role], I want [goal], so that [reason]."
    """

    class Priority(models.TextChoices):
        MUST = "must", "Must have"
        SHOULD = "should", "Should have"
        NICE = "nice", "Nice to have"

    class Origin(models.TextChoices):
        AI = "ai", "Written by AI"
        CLIENT = "client", "Added by the client"
        ADMIN = "admin", "Written by our team"

    project = models.ForeignKey(Project, on_delete=models.CASCADE, related_name="stories")
    role = models.CharField(max_length=80)
    goal = models.CharField(max_length=300)
    reason = models.CharField(max_length=300)
    acceptance_criteria = models.JSONField(default=list)
    priority = models.CharField(max_length=8, choices=Priority.choices)
    # The order the AI wrote them in, so the list reads the same every time.
    position = models.PositiveSmallIntegerField()
    # Which AI wrote it (AI6), kept for measuring AI quality later (AI7).
    provider = models.CharField(max_length=20, blank=True)
    origin = models.CharField(max_length=8, choices=Origin.choices, default=Origin.AI)
    # True once the client has changed an AI-written story (AI7).
    client_edited = models.BooleanField(default=False)
    # The GitHub issue made from this story, so re-sending updates it (G5).
    github_issue_number = models.PositiveIntegerField(null=True, blank=True)
    # True while the story's GitHub issue is closed: the feature is done (C10).
    github_issue_closed = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["position"]
        verbose_name_plural = "user stories"

    def __str__(self) -> str:
        return f"As a {self.role}, I want {self.goal}"

    def snapshot(self) -> dict:
        """The story as plain data, kept in the change log."""
        return {
            "id": self.pk,
            "role": self.role,
            "goal": self.goal,
            "reason": self.reason,
            "acceptance_criteria": self.acceptance_criteria,
            "priority": self.priority,
            # Kept so AI quality (AI7) can still count removed AI stories.
            "origin": self.origin,
        }


class DataModel(models.Model):
    """The information the system must keep, as the AI understood it (AI5).

    Written from the masked interview; the client can ask for changes while
    reviewing and confirms it by approving (C6, C9).
    """

    project = models.OneToOneField(Project, on_delete=models.CASCADE, related_name="data_model")
    # [{"name", "description", "fields": [{"name", "type", "required", "note"}]}]
    entities = models.JSONField(default=list)
    # [{"from_entity", "to_entity", "kind", "description"}]
    relationships = models.JSONField(default=list)
    provider = models.CharField(max_length=20, blank=True)
    confirmed_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    def __str__(self) -> str:
        return f"Data model for {self.project}"

    def for_ai(self) -> dict:
        return {"entities": self.entities, "relationships": self.relationships}


class Demo(models.Model):
    """A clickable sketch of the client's app, drawn from their stories (AI8, C12).

    Only a preview with invented examples: the stories stay the agreement.
    """

    project = models.OneToOneField(Project, on_delete=models.CASCADE, related_name="demo")
    # [{"name", "summary", "story_ids", "sections": [{"kind", "title", "text",
    #   "items": [{"title", "detail", "tag"}], "button", "goes_to"}]}]
    screens = models.JSONField(default=list)
    # The look, picked at random from demo.THEMES; the client can try others.
    theme = models.CharField(max_length=20)
    provider = models.CharField(max_length=20, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    def __str__(self) -> str:
        return f"Demo for {self.project}"


class StoryChange(models.Model):
    """One change our team made to a client-approved story (A4).

    Records who made it, when, and the stories before and after, so every
    change can be traced. Rows are never edited or deleted by the app.
    """

    class Action(models.TextChoices):
        EDIT = "edit", "Edited"
        REJECT = "reject", "Rejected"
        MERGE = "merge", "Merged"
        SPLIT = "split", "Split"

    project = models.ForeignKey(Project, on_delete=models.CASCADE, related_name="story_changes")
    action = models.CharField(max_length=8, choices=Action.choices)
    # Kept if the admin's account is later removed, so the record survives.
    changed_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, related_name="+"
    )
    before = models.JSONField(default=list)
    after = models.JSONField(default=list)
    note = models.TextField(blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at", "-id"]

    def __str__(self) -> str:
        return f"{self.get_action_display()} on {self.project} by {self.changed_by}"


class FollowUpQuestion(models.Model):
    """A question the AI asks to fill a gap in the client's explanation (AI3, C5).

    `masked_answer` is the answer with personal data hidden (AI2); it is the
    only version ever sent to an AI model.
    """

    class Status(models.TextChoices):
        OPEN = "open", "Waiting for an answer"
        ANSWERED = "answered", "Answered"
        NOT_SURE = "not_sure", "Not sure"

    project = models.ForeignKey(Project, on_delete=models.CASCADE, related_name="questions")
    topic = models.CharField(max_length=16, choices=list(TOPICS.items()))
    question = models.CharField(max_length=300)
    # The order the AI asked them in: the most important first.
    position = models.PositiveSmallIntegerField()
    status = models.CharField(max_length=10, choices=Status.choices, default=Status.OPEN)
    answer = models.TextField(blank=True)
    masked_answer = models.TextField(blank=True, editable=False)
    provider = models.CharField(max_length=20)
    created_at = models.DateTimeField(auto_now_add=True)
    answered_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        ordering = ["position"]

    def __str__(self) -> str:
        return self.question

    def save(self, *args, **kwargs):
        # Always recomputed, so the masked copy can never fall out of step.
        self.masked_answer = mask_personal_data(self.answer)
        super().save(*args, **kwargs)


class GitHubPush(models.Model):
    """One attempt to send a project to GitHub (A5, G6), kept as a record."""

    class Status(models.TextChoices):
        RUNNING = "running", "Running"
        SUCCEEDED = "succeeded", "Succeeded"
        FAILED = "failed", "Failed"

    project = models.ForeignKey(Project, on_delete=models.CASCADE, related_name="github_pushes")
    pushed_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, related_name="+"
    )
    repo = models.CharField(max_length=140)
    status = models.CharField(max_length=10, choices=Status.choices, default=Status.RUNNING)
    issues_created = models.PositiveSmallIntegerField(default=0)
    issues_updated = models.PositiveSmallIntegerField(default=0)
    commit_url = models.URLField(blank=True)
    # Shown to the admin when a push fails; never contains a token.
    error = models.TextField(blank=True)
    started_at = models.DateTimeField(auto_now_add=True)
    finished_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        ordering = ["-started_at", "-id"]

    def __str__(self) -> str:
        return f"Push of {self.project} to {self.repo}: {self.get_status_display()}"


class DeletionRecord(models.Model):
    """Proof that a project was deleted (C11, P3).

    Deliberately holds no content and no name: only IDs, counts and why, so
    the record itself keeps nothing personal.
    """

    class Reason(models.TextChoices):
        CLIENT_REQUEST = "client_request", "Deleted by the client"
        RETENTION = "retention", "Retention period ended"

    project_id = models.PositiveBigIntegerField()
    owner_id = models.PositiveBigIntegerField(null=True)
    reason = models.CharField(max_length=16, choices=Reason.choices)
    transcripts = models.PositiveIntegerField(default=0)
    stories = models.PositiveIntegerField(default=0)
    project_created_at = models.DateTimeField()
    deleted_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-deleted_at"]

    def __str__(self) -> str:
        return f"Project {self.project_id}: {self.get_reason_display()}"


class AIUsage(models.Model):
    """How much of each AI provider's free quota we used, per day (A7, N1, N8).

    One row per UTC day, provider and feature. Workers AI reports its cost in
    "neurons" (10,000 free per day); Groq reports its own request limit and
    what's left in response headers, so we store what it last told us.
    """

    day = models.DateField()
    provider = models.CharField(max_length=20)
    # transcription, follow_up_questions or user_stories
    feature = models.CharField(max_length=30)
    calls = models.PositiveIntegerField(default=0)
    neurons = models.FloatField(default=0)
    request_limit = models.PositiveIntegerField(null=True, blank=True)
    requests_remaining = models.PositiveIntegerField(null=True, blank=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-day", "provider", "feature"]
        constraints = [
            models.UniqueConstraint(fields=["day", "provider", "feature"], name="one_usage_row_per_day")
        ]

    def __str__(self) -> str:
        return f"{self.day} {self.provider} {self.feature}: {self.calls} calls"


class AuditEvent(models.Model):
    """One thing that happened to a project, for the team's audit log (A8).

    Append-only: written by the app, never edited. The detail holds only
    counts, IDs, providers and repo names, never what the client said, so the
    log itself keeps nothing personal. Deleting a project deletes its events;
    the DeletionRecord remains as proof.
    """

    class Actor(models.TextChoices):
        CLIENT = "client", "Client"
        TEAM = "team", "Team"
        AI = "ai", "AI"
        GITHUB = "github", "GitHub"

    class Action(models.TextChoices):
        PROJECT_CREATED = "project_created", "Project started"
        RECORDING_TRANSCRIBED = "recording_transcribed", "Recording transcribed"
        QUESTIONS_ASKED = "questions_asked", "Follow-up questions written"
        QUESTION_ANSWERED = "question_answered", "Question answered"
        STORIES_WRITTEN = "stories_written", "Stories written"
        STORIES_REWRITTEN = "stories_rewritten", "Stories rewritten"
        STORY_ADDED = "story_added", "Story added"
        STORY_EDITED = "story_edited", "Story edited"
        STORY_REMOVED = "story_removed", "Story removed"
        DATA_MODEL_WRITTEN = "data_model_written", "Data summary written"
        DATA_MODEL_REWRITTEN = "data_model_rewritten", "Data summary rewritten"
        DEMO_DRAWN = "demo_drawn", "Demo drawn"
        DEMO_REDRAWN = "demo_redrawn", "Demo redrawn"
        APPROVED = "approved", "Approved by the client"
        TEAM_EDIT = "team_edit", "Story edited by the team"
        TEAM_REJECT = "team_reject", "Story rejected by the team"
        TEAM_MERGE = "team_merge", "Stories merged by the team"
        TEAM_SPLIT = "team_split", "Story split by the team"
        REPO_CONNECTED = "repo_connected", "Repository connected"
        SENT_TO_GITHUB = "sent_to_github", "Sent to GitHub"
        SEND_FAILED = "send_failed", "Sending to GitHub failed"
        PROGRESS_UPDATED = "progress_updated", "Progress updated from GitHub"
        AI_QUEUED = "ai_queued", "Saved for later: AI busy"
        AI_QUEUE_GAVE_UP = "ai_queue_gave_up", "Gave up waiting for the AI"

    project = models.ForeignKey(Project, on_delete=models.CASCADE, related_name="audit_events")
    actor = models.CharField(max_length=8, choices=Actor.choices)
    # Who, when a person did it (the client or a team member).
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True, related_name="+"
    )
    action = models.CharField(max_length=24, choices=Action.choices)
    detail = models.CharField(max_length=200, blank=True)
    # Set by the app; not auto_now_add, so history can be backfilled with its real times.
    created_at = models.DateTimeField(default=timezone.now, db_index=True)

    class Meta:
        ordering = ["-created_at", "-id"]
        indexes = [models.Index(fields=["project", "-created_at"])]

    def __str__(self) -> str:
        return f"{self.get_action_display()} ({self.project_id})"


class AIJob(models.Model):
    """An AI request saved for later because every provider was busy (N3).

    Holds only the kind of job and, for a rewrite, the client's note already
    masked (AI2). The queue processor runs it again until it works.
    """

    class Kind(models.TextChoices):
        QUESTIONS = "questions", "Writing follow-up questions"
        STORIES = "stories", "Writing your stories"
        REVISE_STORIES = "revise_stories", "Rewriting your stories"
        DATA_MODEL = "data_model", "Summarising your data"
        DEMO = "demo", "Drawing your demo"

    class Status(models.TextChoices):
        QUEUED = "queued", "Waiting"
        DONE = "done", "Done"
        # The project moved on (e.g. the client approved), so it isn't needed.
        CANCELLED = "cancelled", "No longer needed"
        FAILED = "failed", "Gave up"

    project = models.ForeignKey(Project, on_delete=models.CASCADE, related_name="ai_jobs")
    kind = models.CharField(max_length=16, choices=Kind.choices)
    masked_note = models.TextField(blank=True)
    status = models.CharField(max_length=10, choices=Status.choices, default=Status.QUEUED)
    attempts = models.PositiveSmallIntegerField(default=0)
    created_at = models.DateTimeField(auto_now_add=True)
    last_tried_at = models.DateTimeField(null=True, blank=True)
    finished_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        ordering = ["created_at", "id"]
        constraints = [
            # At most one waiting job of each kind per project.
            models.UniqueConstraint(
                fields=["project", "kind"],
                condition=models.Q(status="queued"),
                name="one_queued_ai_job_per_kind",
            )
        ]

    def __str__(self) -> str:
        return f"{self.get_kind_display()} ({self.get_status_display()})"


class BackupRecord(models.Model):
    """One weekly database backup (P5), recorded by the backup job after upload.

    The backup itself is an encrypted file kept by GitHub Actions; only the
    owner's private key can open it. This row only says that it exists.
    """

    name = models.CharField(max_length=120)
    size_bytes = models.PositiveBigIntegerField()
    sha256 = models.CharField(max_length=64)
    run_url = models.URLField(blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]

    def __str__(self) -> str:
        return self.name


class Notification(models.Model):
    """A message for a client, shown on their dashboard: e.g. our team approved
    their plan, or a feature was built. Holds only the project name and our own
    wording, never anything the client said."""

    class Kind(models.TextChoices):
        APPROVED = "approved", "Approved by our team"
        BUILT = "built", "Feature built"

    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="notifications")
    project = models.ForeignKey(Project, on_delete=models.CASCADE, related_name="notifications")
    kind = models.CharField(max_length=12, choices=Kind.choices)
    title = models.CharField(max_length=160)
    body = models.CharField(max_length=300, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    read_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        ordering = ["-created_at", "-id"]
        indexes = [models.Index(fields=["user", "read_at"])]

    def __str__(self) -> str:
        return self.title
