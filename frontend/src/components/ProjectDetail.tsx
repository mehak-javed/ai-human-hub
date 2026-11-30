"use client";

import { useCallback, useState } from "react";

import { ProjectActions } from "@/components/ProjectActions";
import { ProgressBar } from "@/components/story-ui";
import { Transcripts } from "@/components/Transcripts";
import { getProject, type Project, PROJECT_STATUSES, PROJECT_TYPES } from "@/lib/api";
import { useApi } from "@/lib/useApi";

const dateTimeFormat = new Intl.DateTimeFormat("en-GB", {
  dateStyle: "medium",
  timeStyle: "short",
});

export function ProjectDetail({ id }: { id: string }) {
  const load = useCallback(
    (token: string, signal: AbortSignal) => getProject(token, id, signal),
    [id],
  );
  const state = useApi(load);
  // Set when the project changes on this page, e.g. after approving.
  const [updated, setUpdated] = useState<Project | null>(null);

  if (state.kind === "loading") {
    return <p role="status">Loading project…</p>;
  }
  if (state.kind === "error") {
    return (
      <p role="status">
        {state.status === 404 ? "Project not found." : "Could not load this project."}
      </p>
    );
  }

  const project = updated ?? state.data;
  return (
    <>
      <h1 className="text-3xl font-semibold">{project.name}</h1>
      <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 rounded-lg border border-neutral-300 p-4 text-sm dark:border-neutral-700">
        <dt className="font-medium">Type</dt>
        <dd>{PROJECT_TYPES[project.project_type]}</dd>
        <dt className="font-medium">Status</dt>
        <dd>{PROJECT_STATUSES[project.status]}</dd>
        <dt className="font-medium">Consent given</dt>
        <dd>{dateTimeFormat.format(new Date(project.consent_given_at))}</dd>
        {project.approved_at && (
          <>
            <dt className="font-medium">Approved</dt>
            <dd>{dateTimeFormat.format(new Date(project.approved_at))}</dd>
          </>
        )}
      </dl>
      {project.waiting_for_ai.length > 0 && (
        <p role="status" className="rounded-md bg-amber-50 p-3 text-sm text-amber-950 dark:bg-amber-950 dark:text-amber-100">
          ⏳ Our AI hit its free limit, so we saved this for later: {project.waiting_for_ai.join(", ").toLowerCase()}. It
          will finish automatically; check back here in a while.
        </p>
      )}
      {project.progress && <ProgressBar progress={project.progress} />}
      <Transcripts project={project} onProjectChange={setUpdated} />
      <ProjectActions project={project} />
    </>
  );
}