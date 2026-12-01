"use client";

import Link from "next/link";

import { StatusPill, STAGES } from "@/components/status";
import { listProjects, PROJECT_TYPES } from "@/lib/api";
import { useApi } from "@/lib/useApi";

const dateFormat = new Intl.DateTimeFormat("en-GB", { dateStyle: "medium" });

export function ProjectList() {
  const state = useApi(listProjects);

  if (state.kind === "loading") {
    return (
      <div role="status" className="flex flex-col gap-3">
        <span className="sr-only">Loading your projects…</span>
        {[0, 1].map((i) => (
          <div key={i} className="card h-28 animate-pulse bg-surface-2" />
        ))}
      </div>
    );
  }
  if (state.kind === "error") {
    return <p role="status" className="card p-6 text-ink-2">We couldn&apos;t load your projects just now. Please refresh the page.</p>;
  }
  if (state.data.length === 0) {
    return (
      <div className="card flex flex-col items-center gap-4 p-10 text-center">
        <span aria-hidden className="flex h-14 w-14 items-center justify-center rounded-2xl bg-brand-soft text-2xl">
          💡
        </span>
        <div className="flex flex-col gap-1">
          <h3 className="text-lg font-semibold">Start your first project</h3>
          <p className="max-w-sm text-ink-2">
            Give it a name, then tell us about your idea by voice. It takes about ten minutes.
          </p>
        </div>
        <Link href="/projects/new" className="btn btn-primary">
          Start a project
        </Link>
      </div>
    );
  }
  return (
    <ul className="flex flex-col gap-3">
      {state.data.map((project) => {
        const progress = project.progress;
        const percent = progress?.total ? Math.round((progress.done / progress.total) * 100) : 0;
        return (
          <li key={project.id}>
            <Link
              href={`/projects/${project.id}`}
              className="card group flex flex-col gap-3 p-5 transition hover:border-brand hover:shadow-md"
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="flex flex-col">
                  <span className="text-lg font-semibold group-hover:text-brand">{project.name}</span>
                  <span className="text-sm text-ink-3">
                    {PROJECT_TYPES[project.project_type]} · started {dateFormat.format(new Date(project.created_at))}
                  </span>
                </div>
                <StatusPill status={project.status} />
              </div>
              <p className="text-sm text-ink-2">{STAGES[project.status].next}</p>
              {progress && (
                <div className="flex items-center gap-3 text-sm">
                  <div className="h-2 flex-1 overflow-hidden rounded-full bg-surface-2" aria-hidden>
                    <div className="h-full rounded-full bg-ok" style={{ width: `${percent}%` }} />
                  </div>
                  <span className="tabular-nums text-ink-2">
                    {progress.done} of {progress.total} built
                  </span>
                </div>
              )}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
