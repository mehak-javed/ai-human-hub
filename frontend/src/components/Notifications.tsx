"use client";

import Link from "next/link";
import { useState } from "react";

import { useAction } from "@/components/story-ui";
import { getNotifications, markNotificationsRead } from "@/lib/api";
import { useApi } from "@/lib/useApi";

const timeFormat = new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeStyle: "short" });

/** News about the client's projects, newest first. Hidden until there is some. */
export function Notifications() {
  const state = useApi(getNotifications);
  const [allRead, setAllRead] = useState(false);
  const { busy, run } = useAction();

  if (state.kind !== "loaded" || state.data.notifications.length === 0) return null;
  const unread = allRead ? 0 : state.data.unread;

  return (
    <section id="updates" aria-labelledby="updates-heading" className="card flex scroll-mt-24 flex-col gap-4 p-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="updates-heading" className="text-2xl font-bold tracking-tight">
          Updates
          {unread > 0 && <span className="pill ml-3 bg-brand text-on-brand align-middle">{unread} new</span>}
        </h2>
        {unread > 0 && (
          <button
            type="button"
            disabled={busy}
            onClick={() =>
              run(async (token) => {
                await markNotificationsRead(token);
                setAllRead(true);
                window.dispatchEvent(new Event("notifications-read"));
              })
            }
            className="text-sm font-medium text-brand underline-offset-4 hover:underline"
          >
            Mark all as read
          </button>
        )}
      </div>
      <ul className="flex flex-col gap-2">
        {state.data.notifications.map((note) => {
          const isNew = !note.read && !allRead;
          return (
            <li key={note.id}>
              <Link
                href={`/projects/${note.project_id}`}
                className={`flex gap-4 rounded-2xl p-4 transition hover:bg-surface-2 ${isNew ? "bg-brand-soft" : ""}`}
              >
                <span
                  aria-hidden
                  className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-lg ${
                    note.kind === "approved" ? "bg-ok-soft text-ok" : "bg-brand-soft text-brand"
                  }`}
                >
                  {note.kind === "approved" ? "✓" : "★"}
                </span>
                <span className="flex flex-col gap-0.5">
                  <span className="font-semibold">
                    {note.title}
                    {isNew && <span className="sr-only"> (new)</span>}
                  </span>
                  {note.body && <span className="text-sm text-ink-2">{note.body}</span>}
                  <span className="text-xs text-ink-3">{timeFormat.format(new Date(note.created_at))}</span>
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
