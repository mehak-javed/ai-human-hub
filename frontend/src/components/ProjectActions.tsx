"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

import { buttonClass, ErrorText, useAction } from "@/components/story-ui";
import { deleteProject, downloadRequirements, type Project } from "@/lib/api";

/** Download the approved requirements (P4) and delete the project (C11). */
export function ProjectActions({ project }: { project: Project }) {
  const router = useRouter();
  const [confirming, setConfirming] = useState(false);
  const download = useAction();
  const remove = useAction();
  const approved = project.status === "awaiting_admin" || project.status === "sent_to_github";

  return (
    <section className="flex flex-col gap-3 border-t border-line pt-6">
      <h2 className="text-2xl font-bold tracking-tight">{approved ? "Download or delete" : "Delete this project"}</h2>

      {approved && (
        <div className="flex flex-col items-start gap-1">
          <button
            type="button"
            disabled={download.busy}
            onClick={() =>
              download.run(async (token) => {
                const { blob, filename } = await downloadRequirements(token, project.id);
                const url = URL.createObjectURL(blob);
                const link = document.createElement("a");
                link.href = url;
                link.download = filename;
                link.click();
                URL.revokeObjectURL(url);
              })
            }
            className={buttonClass}
          >
            {download.busy ? "Preparing…" : "Download your plan"}
          </button>
          <ErrorText error={download.error} />
        </div>
      )}

      {confirming ? (
        <div className="flex flex-col items-start gap-2 card border-danger p-4 text-sm">
          <p>
            Delete <strong>{project.name}</strong>? Your recordings&apos; text, answers and plan
            are removed straight away and can&apos;t be recovered.
            {project.status === "sent_to_github" &&
              " Work our developers have already started on your project isn't affected."}
          </p>
          <div className="flex gap-2">
            <button
              type="button"
              disabled={remove.busy}
              onClick={() =>
                remove.run(async (token) => {
                  await deleteProject(token, project.id);
                  router.push("/dashboard");
                })
              }
              className="btn bg-red-600 text-white hover:bg-red-700"
            >
              {remove.busy ? "Deleting…" : "Yes, delete everything"}
            </button>
            <button type="button" disabled={remove.busy} onClick={() => setConfirming(false)} className={buttonClass}>
              Keep my project
            </button>
          </div>
          <ErrorText error={remove.error} />
        </div>
      ) : (
        <button type="button" onClick={() => setConfirming(true)} className="self-start text-sm text-danger underline">
          Delete project
        </button>
      )}
    </section>
  );
}
