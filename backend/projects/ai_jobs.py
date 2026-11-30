"""The AI jobs a client can start, run now or later from the queue (N3).

Each job reads only masked text (AI2), saves its result and records it in the
audit log (A8). If every AI provider is busy it raises `AIBusy` and changes
nothing, so the same job can be queued and run again later.

Recordings are not here: their audio is never stored (privacy), so a
transcription can't wait in a queue.
"""

from django.db import transaction

from .audit import Action, Actor, plural, provider_name, record
from .data_model import DataModelGenerationError, generate_data_model
from .masking import mask_personal_data
from .models import DataModel, FollowUpQuestion, Project, UserStory
from .questions import QuestionGenerationError, generate_questions
from .stories import NOT_SURE, StoryGenerationError, generate_stories


class AIBusy(Exception):
    """Every AI provider failed or is over its free limit."""


def story_for_ai(story: UserStory) -> dict:
    """A story as the AI sees it: client edits may contain personal data (AI2)."""
    return {
        "role": mask_personal_data(story.role),
        "goal": mask_personal_data(story.goal),
        "reason": mask_personal_data(story.reason),
        "acceptance_criteria": [mask_personal_data(c) for c in story.acceptance_criteria],
        "priority": story.priority,
    }


def interview_for_ai(project: Project) -> tuple[list[str], list[tuple[str, str]]]:
    """The masked transcripts and follow-up answers (AI2)."""
    masked_transcripts = list(project.transcripts.values_list("masked_text", flat=True))
    answers = [
        (q.question, NOT_SURE if q.status == FollowUpQuestion.Status.NOT_SURE else q.masked_answer)
        for q in project.questions.exclude(status=FollowUpQuestion.Status.OPEN)
    ]
    return masked_transcripts, answers


def ask_questions(project: Project) -> None:
    """AI3: find what's missing from the interview and save the questions."""
    masked_transcripts = list(project.transcripts.values_list("masked_text", flat=True))
    try:
        result = generate_questions(masked_transcripts)
    except QuestionGenerationError as exc:
        raise AIBusy from exc
    FollowUpQuestion.objects.bulk_create(
        FollowUpQuestion(
            project=project,
            position=position,
            provider=result.provider,
            topic=draft.topic,
            question=draft.question,
        )
        for position, draft in enumerate(result.questions)
    )
    record(
        project,
        Action.QUESTIONS_ASKED,
        Actor.AI,
        f"{provider_name(result.provider)} asked {plural(len(result.questions), 'question')}",
    )


def write_stories(project: Project, masked_note: str = "") -> None:
    """AI4, C9: write the stories, or rewrite them following the client's
    (already masked) note. The project then waits for the client's review."""
    masked_transcripts, answers = interview_for_ai(project)
    rewriting = bool(masked_note)
    try:
        result = generate_stories(
            masked_transcripts,
            answers,
            current_stories=[story_for_ai(s) for s in project.stories.all()] if rewriting else None,
            change_request=masked_note or None,
        )
    except StoryGenerationError as exc:
        raise AIBusy from exc

    # In one transaction: the client sees either the old set or the new one,
    # never a mix or an empty list.
    with transaction.atomic():
        project.stories.all().delete()
        UserStory.objects.bulk_create(
            UserStory(project=project, position=position, provider=result.provider, **story.model_dump())
            for position, story in enumerate(result.stories)
        )
        project.status = Project.Status.AWAITING_CLIENT
        project.save(update_fields=["status", "updated_at"])
    record(
        project,
        Action.STORIES_REWRITTEN if rewriting else Action.STORIES_WRITTEN,
        Actor.AI,
        f"{provider_name(result.provider)} wrote {plural(len(result.stories), 'story')}"
        + (", following the client's note" if rewriting else ""),
    )


def write_data_model(project: Project, masked_note: str = "") -> DataModel:
    """AI5: write the data summary, or rewrite it following the masked note."""
    current = DataModel.objects.filter(project=project).first()
    rewriting = bool(masked_note and current)
    masked_transcripts, answers = interview_for_ai(project)
    try:
        result = generate_data_model(
            masked_transcripts,
            answers,
            [story_for_ai(story) for story in project.stories.all()],
            # Rewrite from the current summary only when asked for a change.
            current_model=current.for_ai() if rewriting else None,
            change_request=masked_note or None,
        )
    except DataModelGenerationError as exc:
        raise AIBusy from exc

    data = result.model.model_dump()
    saved, _ = DataModel.objects.update_or_create(
        project=project,
        defaults={
            "entities": data["entities"],
            "relationships": data["relationships"],
            "provider": result.provider,
            "confirmed_at": None,
        },
    )
    record(
        project,
        Action.DATA_MODEL_REWRITTEN if rewriting else Action.DATA_MODEL_WRITTEN,
        Actor.AI,
        f"{provider_name(result.provider)} listed {plural(len(data['entities']), 'entity')}"
        + (", following the client's note" if rewriting else ""),
    )
    return saved
