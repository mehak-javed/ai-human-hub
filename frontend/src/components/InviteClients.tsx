"use client";

import { type FormEvent, useCallback, useState } from "react";

import { buttonClass, ErrorText, inputClass, useAction } from "@/components/story-ui";
import { type Invitation, inviteClient, listInvitations, revokeInvitation } from "@/lib/api";
import { useApi } from "@/lib/useApi";

const dateFormat = new Intl.DateTimeFormat("en-GB", { dateStyle: "medium" });

/** A1: invite a client by email; Clerk sends the link. Lists invitations not yet used. */
export function InviteClients() {
  const load = useCallback((token: string, signal: AbortSignal) => listInvitations(token, signal), []);
  const state = useApi(load);
  // Changes made on this page, on top of what was loaded.
  const [added, setAdded] = useState<Invitation[]>([]);
  const [revoked, setRevoked] = useState<string[]>([]);
  const [email, setEmail] = useState("");
  const [sentTo, setSentTo] = useState<string | null>(null);
  const invite = useAction();
  const revoke = useAction();

  if (state.kind === "loading") return <p role="status">Loading invitations…</p>;
  if (state.kind === "error") {
    return <p role="status">{state.status === 403 ? "This page is only for our team." : "Could not load the invitations."}</p>;
  }

  const waiting = [...added, ...state.data.invitations.filter((i) => !added.some((a) => a.id === i.id))].filter(
    (i) => !revoked.includes(i.id),
  );

  function submit(event: FormEvent) {
    event.preventDefault();
    setSentTo(null);
    invite.run(async (token) => {
      const created = await inviteClient(token, email.trim());
      setAdded((current) => [created, ...current]);
      setSentTo(created.email);
      setEmail("");
    });
  }

  return (
    <div className="flex flex-col gap-6">
      <form onSubmit={submit} className="flex flex-col gap-3 rounded-lg border border-neutral-300 p-4 dark:border-neutral-700">
        <label className="flex flex-col gap-1 text-sm">
          <span className="font-semibold">Client&apos;s email address</span>
          Clerk emails them a link to create their account. It works once and expires after 7 days.
          <input
            type="email"
            required
            autoComplete="off"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className={`${inputClass} sm:max-w-sm`}
          />
        </label>
        <button type="submit" disabled={invite.busy || !email.trim()} className={`${buttonClass} self-start`}>
          {invite.busy ? "Sending…" : "Send invitation"}
        </button>
        {sentTo && (
          <p role="status" className="text-sm">
            ✓ Invitation sent to {sentTo}.
          </p>
        )}
        <ErrorText error={invite.error} />
      </form>

      <section aria-labelledby="waiting-heading" className="flex flex-col gap-2">
        <h2 id="waiting-heading" className="text-xl font-semibold">
          Waiting to be accepted ({waiting.length})
        </h2>
        {waiting.length === 0 ? (
          <p className="text-sm text-neutral-600 dark:text-neutral-300">No open invitations.</p>
        ) : (
          <ul className="flex flex-col divide-y divide-neutral-200 rounded-lg border border-neutral-300 dark:divide-neutral-800 dark:border-neutral-700">
            {waiting.map((invitation) => (
              <li key={invitation.id} className="flex flex-wrap items-center justify-between gap-2 p-3 text-sm">
                <span>
                  <span className="font-medium">{invitation.email}</span>
                  <span className="block text-xs text-neutral-500">
                    Sent {dateFormat.format(new Date(invitation.created_at))}
                    {invitation.expires_at && ` · expires ${dateFormat.format(new Date(invitation.expires_at))}`}
                  </span>
                </span>
                <button
                  type="button"
                  disabled={revoke.busy}
                  className="text-sm text-red-700 underline dark:text-red-400"
                  onClick={() =>
                    revoke.run(async (token) => {
                      await revokeInvitation(token, invitation.id);
                      setRevoked((current) => [...current, invitation.id]);
                    })
                  }
                >
                  Cancel invitation
                </button>
              </li>
            ))}
          </ul>
        )}
        <ErrorText error={revoke.error} />
      </section>
    </div>
  );
}
