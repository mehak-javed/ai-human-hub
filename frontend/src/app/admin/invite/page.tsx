import { Suspense } from "react";

import { InviteClients } from "@/components/InviteClients";
import { RequireSignIn } from "@/components/RequireSignIn";
import { TeamNav } from "@/components/TeamNav";

export default function InvitePage() {
  return (
    <main className="mx-auto flex max-w-4xl flex-col gap-6 px-4 py-12">
      <h1 className="text-3xl font-bold tracking-tight">Invite clients</h1>
      <TeamNav current="invite" />
      <Suspense fallback={<p>Loading…</p>}>
        <RequireSignIn>
          <InviteClients />
        </RequireSignIn>
      </Suspense>
    </main>
  );
}
