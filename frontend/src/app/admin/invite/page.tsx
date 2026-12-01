import { Suspense } from "react";

import { InviteClients } from "@/components/InviteClients";
import { RequireSignIn } from "@/components/RequireSignIn";
import { PageHeader } from "@/components/PageHeader";
import { TeamNav } from "@/components/TeamNav";

export default function InvitePage() {
  return (
    <main className="mx-auto flex max-w-5xl flex-col gap-6 px-4 pb-12">
      <PageHeader eyebrow="For our team" title="Invite clients" />
      <TeamNav current="invite" />
      <Suspense fallback={<p>Loading…</p>}>
        <RequireSignIn>
          <InviteClients />
        </RequireSignIn>
      </Suspense>
    </main>
  );
}
