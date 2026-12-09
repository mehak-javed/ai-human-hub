"use client";

import { type FormEvent, type ReactNode, useState } from "react";

import { buttonClass, ErrorText, inputClass, primaryClass, useAction } from "@/components/story-ui";
import { type AdminProjectDetail, ApiError, connectGitHubRepo, type SendResult, sendToGitHub } from "@/lib/api";

const dateTimeFormat = new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeStyle: "short" });

/** A6, A5: the team's three steps to approve a project, at the top of its page. */
export function ApproveAndSend({ project, onChanged }: { project: AdminProjectDetail; onChanged: () => void }) {
  if (project.status !== "awaiting_admin") return null;
  const connected = Boolean(project.github_repo);

  return (
    <section aria-labelledby="approve-heading" className="card flex flex-col gap-5 border-brand/40 p-6 sm:p-8">
      <div className="flex flex-col gap-1">
        <h2 id="approve-heading" className="text-2xl font-bold tracking-tight">
          Approve and send
        </h2>
        <p className="text-ink-2">
          The client approved this plan. Check it, then send it to the developers. The client is told on their
          dashboard straight away.
        </p>
      </div>

      {!project.github.configured ? (
        <p className="rounded-2xl bg-warn-soft p-4 text-sm text-warn">
          Our GitHub App isn&apos;t set up yet, so nothing can be sent. Add its ID and private key to the API&apos;s
          environment variables.
        </p>
      ) : (
        <ol className="flex flex-col gap-4">
          <Step number={1} done title="Check the plan">
            <a href="#stories" className="font-medium text-brand underline-offset-4 hover:underline">
              {project.stories.length} {project.stories.length === 1 ? "feature" : "features"} below
            </a>
            . Edit, merge, split or reject anything that isn&apos;t right first.
          </Step>
          <Step number={2} done={connected} title="Connect the client's private repository">
            {connected ? (
              <span>
                Connected to{" "}
                <a href={`https://github.com/${project.github_repo}`} className="font-medium underline" target="_blank" rel="noreferrer">
                  {project.github_repo}
                </a>
                .
              </span>
            ) : (
              <span>
                New client? On GitHub, create a <strong>private</strong> repository with a README, then
                {project.github.install_url ? (
                  <>
                    {" "}
                    <a href={project.github.install_url} className="font-medium text-brand underline-offset-4 hover:underline" target="_blank" rel="noreferrer">
                      give our App access to it
                    </a>
                  </>
                ) : (
                  " give our GitHub App access to it"
                )}
                .
              </span>
            )}
            <ConnectRepo project={project} onConnected={onChanged} />
          </Step>
          <Step number={3} done={false} title="Approve and send">
            {connected ? (
              <SendButton project={project} onSent={onChanged} />
            ) : (
              <span className="text-ink-3">Connect a repository first.</span>
            )}
          </Step>
        </ol>
      )}
    </section>
  );
}

function Step({ number, done, title, children }: { number: number; done: boolean; title: string; children: ReactNode }) {
  return (
    <li className="flex gap-4">
      <span
        className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-sm font-bold ${
          done ? "bg-ok-soft text-ok" : "bg-brand-soft text-brand"
        }`}
        aria-hidden
      >
        {done ? "✓" : number}
      </span>
      <div className="flex flex-1 flex-col gap-2 text-sm">
        <p className="text-base font-semibold">
          {title}
          {done && <span className="sr-only"> (done)</span>}
        </p>
        <div className="text-ink-2">{children}</div>
      </div>
    </li>
  );
}

/** Where the project went, and every attempt to send it. */
export function GitHubDelivery({ project }: { project: AdminProjectDetail }) {
  const sent = project.status === "sent_to_github";
  if (!sent && project.pushes.length === 0) return null;

  return (
    <section className="flex flex-col gap-4">
      <h2 className="text-2xl font-bold tracking-tight">Delivery</h2>
      {project.github_repo && (
        <p className="text-sm">
          Repository:{" "}
          <a href={`https://github.com/${project.github_repo}`} className="underline" target="_blank" rel="noreferrer">
            {project.github_repo}
          </a>
          {sent && project.sent_to_github_at && ` · sent ${dateTimeFormat.format(new Date(project.sent_to_github_at))}`}
        </p>
      )}
      {project.pushes.length > 0 && (
        <ol className="flex flex-col gap-2 text-sm">
          {project.pushes.map((push) => (
            <li key={push.id} className="rounded-2xl bg-surface-2 p-4">
              <p className="font-medium">
                {push.status === "succeeded" ? "Sent" : push.status === "failed" ? "Failed" : "Sending"} by{" "}
                {push.pushed_by} · {dateTimeFormat.format(new Date(push.started_at))}
              </p>
              <p className="text-ink-2">
                {push.issues_created} issues created, {push.issues_updated} updated
                {push.commit_url && (
                  <>
                    {" · "}
                    <a href={push.commit_url} className="underline" target="_blank" rel="noreferrer">
                      requirements.md commit
                    </a>
                  </>
                )}
              </p>
              {push.error && <p className="mt-1 text-danger">{push.error}</p>}
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}

function ConnectRepo({ project, onConnected }: { project: AdminProjectDetail; onConnected: () => void }) {
  const [repo, setRepo] = useState(project.github_repo);
  const { busy, error, run } = useAction();

  function submit(event: FormEvent) {
    event.preventDefault();
    run(async (token) => {
      await connectGitHubRepo(token, project.id, repo.trim());
      onConnected();
    });
  }

  return (
    <form onSubmit={submit} className="mt-2 flex flex-col gap-2 text-sm">
      <label className="flex flex-col gap-1 font-medium text-ink">
        Repository (owner/name, or paste its GitHub link)
        <input
          value={repo}
          onChange={(e) => setRepo(e.target.value)}
          placeholder="mehak-javed/client-website"
          required
          maxLength={140}
          className={inputClass}
        />
      </label>
      <button type="submit" disabled={busy || !repo.trim()} className={`${buttonClass} self-start`}>
        {busy ? "Testing the connection…" : project.github_repo ? "Change repository" : "Connect repository"}
      </button>
      <ErrorText error={error} />
    </form>
  );
}

function SendButton({ project, onSent }: { project: AdminProjectDetail; onSent: () => void }) {
  const [confirming, setConfirming] = useState(false);
  const { busy, error, run } = useAction();

  async function send() {
    await run(async (token) => {
      try {
        await sendToGitHub(token, project.id);
      } catch (err) {
        // A failed push is recorded and shown in the list below.
        if (err instanceof ApiError && err.status === 502 && (err.body as SendResult | null)?.push) {
          onSent();
          return;
        }
        throw err;
      }
      onSent();
    });
  }

  return (
    <div className="flex flex-col items-start gap-3 text-sm">
      {confirming ? (
        <>
          <p>
            Approve and send {project.stories.length} {project.stories.length === 1 ? "feature" : "features"} to{" "}
            {project.github_repo}? Each becomes a GitHub issue, requirements.md is committed, the plan is locked, and
            the client is notified.
          </p>
          <div className="flex gap-2">
            <button type="button" disabled={busy} onClick={send} className={primaryClass}>
              {busy ? "Sending…" : "Yes, approve and send"}
            </button>
            <button type="button" disabled={busy} onClick={() => setConfirming(false)} className={buttonClass}>
              Not yet
            </button>
          </div>
        </>
      ) : (
        <button type="button" onClick={() => setConfirming(true)} className={primaryClass}>
          Approve and send to developers
        </button>
      )}
      <ErrorText error={error} />
    </div>
  );
}
