"use client";

import { useAuth } from "@clerk/nextjs";
import { useCallback, useState } from "react";

import { Recorder } from "@/components/Recorder";
import { buttonClass, primaryClass } from "@/components/story-ui";
import {
  answerQuestion,
  answerQuestionByVoice,
  ApiError,
  askQuestions,
  type FollowUpQuestion,
  listQuestions,
  type Project,
  QUESTION_TOPICS,
} from "@/lib/api";
import { useApi } from "@/lib/useApi";

type Props = {
  project: Project;
  /** The AI can only look for gaps once the client has recorded something. */
  hasTranscripts: boolean;
};

// A spoken answer is short: at most two minutes.
const VOICE_ANSWER_SECONDS = 2 * 60;


function errorMessage(error: unknown): string {
  if (error instanceof ApiError) {
    const body = error.body as { detail?: string; non_field_errors?: string[] } | null;
    if (body?.detail) return body.detail;
    if (body?.non_field_errors) return body.non_field_errors.join(" ");
    return "Something went wrong on our side. Please try again in a moment.";
  }
  return "Something went wrong. Please try again.";
}

export function FollowUpQuestions({ project, hasTranscripts }: Props) {
  const load = useCallback(
    (token: string, signal: AbortSignal) => listQuestions(token, project.id, signal),
    [project.id],
  );
  const state = useApi(load);
  // Changes made in this visit replace the list loaded with the page.
  const [changed, setChanged] = useState<FollowUpQuestion[] | null>(null);

  if (state.kind === "loading") {
    return <p role="status">Loading follow-up questions…</p>;
  }
  if (state.kind === "error") {
    return <p role="status">Could not load your follow-up questions.</p>;
  }

  const questions = changed ?? state.data;
  const canChange = project.status === "interviewing";
  // Once the interview has ended, there is nothing to ask any more.
  if (questions.length === 0 && !canChange) {
    return null;
  }

  return (
    <section className="flex flex-col gap-4">
      <div className="flex flex-col gap-1">
        <h2 className="text-2xl font-bold tracking-tight">A few questions</h2>
        <p className="text-ink-2">So we don&apos;t miss anything important.</p>
      </div>
      {questions.length === 0 ? (
        <AskForQuestions
          project={project}
          canAsk={canChange && hasTranscripts}
          hasTranscripts={hasTranscripts}
          asked={changed !== null}
          onAsked={setChanged}
        />
      ) : (
        <QuestionList
          projectId={project.id}
          questions={questions}
          canAnswer={canChange}
          onAnswered={(updated) =>
            setChanged(questions.map((q) => (q.id === updated.id ? updated : q)))
          }
        />
      )}
    </section>
  );
}

function AskForQuestions({
  project,
  canAsk,
  hasTranscripts,
  asked,
  onAsked,
}: {
  project: Project;
  canAsk: boolean;
  hasTranscripts: boolean;
  asked: boolean;
  onAsked: (questions: FollowUpQuestion[]) => void;
}) {
  const { getToken } = useAuth();
  const [asking, setAsking] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (asked) {
    return (
      <p className="card flex items-center gap-3 p-5">
        <span aria-hidden className="flex h-8 w-8 items-center justify-center rounded-full bg-ok-soft font-bold text-ok">
          ✓
        </span>
        You covered everything we needed. Next, we&apos;ll write your plan.
      </p>
    );
  }
  if (!hasTranscripts) {
    return (
      <p className="card p-5 text-ink-2">
        After your recording, our AI will check whether anything important is missing.
      </p>
    );
  }

  async function ask() {
    setAsking(true);
    setError(null);
    try {
      const token = await getToken();
      if (!token) {
        setError("Your session has expired. Please sign in again.");
        return;
      }
      onAsked(await askQuestions(token, project.id));
    } catch (err: unknown) {
      setError(errorMessage(err));
    } finally {
      setAsking(false);
    }
  }

  return (
    <div className="card flex flex-col items-start gap-4 p-6">
      <p className="text-ink-2">
        Finished explaining? Our AI will check for missing details, such as who will use it,
        payments or deadlines, and ask you about them one at a time.
      </p>
      {canAsk && (
        <button type="button" onClick={ask} disabled={asking} className={primaryClass}>
          {asking ? "Checking…" : "Check for missing details"}
        </button>
      )}
      {error && (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      )}
    </div>
  );
}

function QuestionList({
  projectId,
  questions,
  canAnswer,
  onAnswered,
}: {
  projectId: number;
  questions: FollowUpQuestion[];
  canAnswer: boolean;
  onAnswered: (question: FollowUpQuestion) => void;
}) {
  // The question the client chose to change; otherwise the first open one.
  const [chosenId, setChosenId] = useState<number | null>(null);
  const done = questions.filter((q) => q.status !== "open").length;
  const current =
    questions.find((q) => q.id === chosenId) ?? questions.find((q) => q.status === "open") ?? null;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center gap-3">
        <div className="flex gap-1.5" aria-hidden>
          {questions.map((q) => (
            <span
              key={q.id}
              className={`h-2 w-6 rounded-full ${q.status !== "open" ? "bg-brand" : q.id === current?.id ? "bg-brand/40" : "bg-line"}`}
            />
          ))}
        </div>
        <p className="text-sm text-ink-2">
          {done} of {questions.length} answered
        </p>
      </div>

      {current && canAnswer ? (
        <CurrentQuestion
          // A new key resets the typed answer when the question changes.
          key={current.id}
          projectId={projectId}
          question={current}
          number={questions.indexOf(current) + 1}
          total={questions.length}
          onAnswered={(updated) => {
            setChosenId(null);
            onAnswered(updated);
          }}
        />
      ) : (
        done === questions.length && (
          <p className="card flex items-center gap-3 p-5">
            <span aria-hidden className="flex h-8 w-8 items-center justify-center rounded-full bg-ok-soft font-bold text-ok">
              ✓
            </span>
            Thank you, that&apos;s everything. Next, we&apos;ll write your plan.
          </p>
        )
      )}

      {done > 0 && (
        <details className="text-sm">
          <summary className="cursor-pointer text-ink-2">
            Your answers
          </summary>
          <ol className="mt-2 flex flex-col gap-2">
            {questions
              .filter((q) => q.status !== "open")
              .map((q) => (
                <li key={q.id} className="rounded-2xl bg-surface-2 p-4">
                  <p className="font-medium">{q.question}</p>
                  <p className="whitespace-pre-wrap">{q.status === "not_sure" ? "Not sure" : q.answer}</p>
                  {canAnswer && (
                    <button
                      type="button"
                      onClick={() => setChosenId(q.id)}
                      className="mt-1 text-sm font-medium text-brand underline-offset-4 hover:underline"
                    >
                      Change
                    </button>
                  )}
                </li>
              ))}
          </ol>
        </details>
      )}
    </div>
  );
}

function CurrentQuestion({
  projectId,
  question,
  number,
  total,
  onAnswered,
}: {
  projectId: number;
  question: FollowUpQuestion;
  number: number;
  total: number;
  onAnswered: (question: FollowUpQuestion) => void;
}) {
  const { getToken } = useAuth();
  const [text, setText] = useState(question.answer);
  const [byVoice, setByVoice] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function save(answer: string | null) {
    setSaving(true);
    setError(null);
    try {
      const token = await getToken();
      if (!token) {
        setError("Your session has expired. Please sign in again.");
        return;
      }
      onAnswered(await answerQuestion(token, projectId, question.id, answer));
    } catch (err: unknown) {
      setError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="card flex flex-col gap-5 p-6 sm:p-8">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm font-semibold text-ink-3">
          Question {number} of {total}
        </p>
        <span className="pill bg-brand-soft text-brand">{QUESTION_TOPICS[question.topic]}</span>
      </div>
      <p className="text-2xl font-semibold tracking-tight text-balance">{question.question}</p>

      {/* Type or speak: a two-way switch */}
      <div role="group" aria-label="How to answer" className="inline-flex w-fit rounded-full bg-surface-2 p-1 text-sm font-semibold">
        {[
          { voice: false, label: "Type it" },
          { voice: true, label: "Say it" },
        ].map((option) => (
          <button
            key={option.label}
            type="button"
            aria-pressed={byVoice === option.voice}
            onClick={() => setByVoice(option.voice)}
            className={`rounded-full px-4 py-1.5 transition ${byVoice === option.voice ? "bg-ink text-canvas" : "text-ink-2 hover:text-ink"}`}
          >
            {option.label}
          </button>
        ))}
      </div>

      {byVoice ? (
        <Recorder
          maxSeconds={VOICE_ANSWER_SECONDS}
          title="Say your answer"
          hint="Press the button and answer in your own words."
          compact
          send={async (token, audio) => {
            onAnswered(await answerQuestionByVoice(token, projectId, question.id, audio));
          }}
        />
      ) : (
        <>
          <label className="flex flex-col gap-1.5 text-sm font-medium">
            Your answer
            <textarea
              value={text}
              onChange={(event) => setText(event.target.value)}
              rows={4}
              maxLength={2000}
              placeholder="Write as much or as little as you like…"
              className="field font-normal"
            />
          </label>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => save(text)}
              disabled={saving || !text.trim()}
              className={primaryClass}
            >
              {saving ? "Saving…" : "Save and continue →"}
            </button>
            <button type="button" onClick={() => save(null)} disabled={saving} className={buttonClass}>
              I&apos;m not sure
            </button>
          </div>
        </>
      )}

      {error && (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      )}
    </div>
  );
}