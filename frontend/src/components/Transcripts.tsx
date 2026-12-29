"use client";

import { useCallback, useState } from "react";

import { DataModel } from "@/components/DataModel";
import { Demo } from "@/components/Demo";
import { FollowUpQuestions } from "@/components/FollowUpQuestions";
import { Recorder } from "@/components/Recorder";
import { Stories } from "@/components/Stories";
import { listTranscripts, type Project, type Transcript, uploadRecording } from "@/lib/api";
import { useApi } from "@/lib/useApi";

// N2: 15 minutes of audio per interview; one recording is at most 10 minutes.
const INTERVIEW_LIMIT_SECONDS = 15 * 60;
const RECORDING_LIMIT_SECONDS = 10 * 60;

const timeFormat = new Intl.DateTimeFormat("en-GB", { timeStyle: "short" });

type Props = {
  project: Project;
  onProjectChange: (project: Project) => void;
};

export function Transcripts({ project, onProjectChange }: Props) {
  const load = useCallback(
    (token: string, signal: AbortSignal) => listTranscripts(token, project.id, signal),
    [project.id],
  );
  const state = useApi(load);
  const [added, setAdded] = useState<Transcript[]>([]);
  // Bumped when a story changes, so the demo's list of features stays right.
  const [planVersion, setPlanVersion] = useState(0);

  if (state.kind === "loading") {
    return <p role="status">Loading your recordings…</p>;
  }
  if (state.kind === "error") {
    return <p role="status">Could not load your recordings.</p>;
  }

  const transcripts = [...state.data, ...added];
  const usedSeconds = transcripts.reduce((total, t) => total + (t.duration_seconds ?? 0), 0);
  const remainingSeconds = Math.floor(INTERVIEW_LIMIT_SECONDS - usedSeconds);
  const canRecord = project.status === "interviewing" && remainingSeconds > 0;

  return (
    <div className="flex flex-col gap-6">
      {canRecord ? (
        <Recorder
          maxSeconds={Math.min(RECORDING_LIMIT_SECONDS, remainingSeconds)}
          send={async (token, audio) => {
            const transcript = await uploadRecording(token, project.id, audio);
            setAdded((current) => [...current, transcript]);
          }}
        />
      ) : (
        project.status === "interviewing" && (
          <p>You&apos;ve used the full 15 minutes of recording time for this interview.</p>
        )
      )}

      {transcripts.length === 0 ? (
        // A new project: say what happens next, instead of showing empty sections.
        <section aria-labelledby="next-heading" className="card flex flex-col gap-4 p-6">
          <h2 id="next-heading" className="text-xl font-bold tracking-tight">
            What happens next
          </h2>
          <ol className="flex flex-col gap-3 text-ink-2">
            {[
              "Record your idea. You can do it in a few short recordings, and we'll show your words as text.",
              "Answer a few quick questions, so nothing important is missed.",
              "Check the plan we write for you, change anything, then approve it.",
            ].map((step, index) => (
              <li key={step} className="flex gap-3">
                <span aria-hidden className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-brand-soft text-sm font-bold text-brand">
                  {index + 1}
                </span>
                {step}
              </li>
            ))}
          </ol>
          <p className="text-sm text-ink-3">You can stop at any time and carry on later. Everything is saved as you go.</p>
        </section>
      ) : (
        <section className="flex flex-col gap-3">
          <h2 className="text-2xl font-bold tracking-tight">What you&apos;ve told us</h2>
          <ol className="flex flex-col gap-3">
            {transcripts.map((transcript) => (
              <li key={transcript.id} className="card p-5">
                <p className="whitespace-pre-wrap">{transcript.text}</p>
                <details className="mt-3 text-sm">
                  <summary className="cursor-pointer text-ink-2">
                    What our AI will see
                  </summary>
                  <p className="mt-2 whitespace-pre-wrap rounded-md bg-surface-2 p-3">
                    {transcript.masked_text}
                  </p>
                  <p className="mt-1 text-xs text-ink-3">
                    Names, emails, phone numbers and addresses are hidden before any AI reads your
                    words.
                  </p>
                </details>
                <p className="mt-2 text-xs text-ink-3">
                  Recorded at {timeFormat.format(new Date(transcript.created_at))}
                </p>
              </li>
            ))}
          </ol>
        </section>
      )}

      {/* Later steps appear once there's something to work with. */}
      {(transcripts.length > 0 || project.status !== "interviewing") && (
        <>
          <FollowUpQuestions project={project} hasTranscripts={transcripts.length > 0} />
          <Demo project={project} planVersion={planVersion} />
          <Stories
            project={project}
            hasTranscripts={transcripts.length > 0}
            onProjectChange={onProjectChange}
            onStoriesChange={() => setPlanVersion((v) => v + 1)}
          />
          <DataModel project={project} />
        </>
      )}
    </div>
  );
}