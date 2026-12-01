"use client";

import Link from "next/link";
import { useCallback, useState } from "react";

import { Journey } from "@/components/Journey";
import { ProjectActions } from "@/components/ProjectActions";
import { StatusPill } from "@/components/status";
import { ProgressBar } from "@/components/story-ui";
import { Transcripts } from "@/components/Transcripts";
import { getProject, type Project, PROJECT_TYPES } from "@/lib/api";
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
      <header className="flex flex-col gap-3">
        <Link href="/dashboard" className="text-sm font-medium text-ink-3 hover:text-brand">
          ← My projects
        </Link>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-3xl font-bold tracking-tight">{project.name}</h1>
          <StatusPill status={project.status} />
        </div>
        <p className="text-sm text-ink-3">
          {PROJECT_TYPES[project.project_type]} · started {dateTimeFormat.format(new Date(project.consent_given_at))}
          {project.approved_at && ` · approved ${dateTimeFormat.format(new Date(project.approved_at))}`}
        </p>
      </header>
      <Journey status={project.status} />
      {project.waiting_for_ai.length > 0 && (
        <p role="status" className="card border-warn/30 bg-warn-soft p-4 text-sm text-warn">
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