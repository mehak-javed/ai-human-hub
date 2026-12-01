"use client";

import { getMe } from "@/lib/api";
import { useApi } from "@/lib/useApi";

/** The client's own details, in plain words: no internal IDs (our clients aren't developers). */
export function MyAccount() {
  const state = useApi(getMe);

  if (state.kind === "loading") {
    return <p role="status">Loading your details…</p>;
  }
  if (state.kind === "error") {
    return <p role="status">We couldn&apos;t load your details just now. Please refresh the page.</p>;
  }
  const { name, email } = state.data;
  return (
    <dl className="card grid grid-cols-[auto_1fr] gap-x-6 gap-y-2 p-5 text-sm">
      {name && name !== email && (
        <>
          <dt className="font-medium">Name</dt>
          <dd>{name}</dd>
        </>
      )}
      <dt className="font-medium">Email</dt>
      <dd className="break-all">{email || "Not available yet"}</dd>
      <dd className="col-span-2 mt-1 text-xs text-ink-3">
        To change these, use your picture in the top right corner.
      </dd>
    </dl>
  );
}
