import { Suspense } from "react";

import { RequireSignIn } from "@/components/RequireSignIn";
import { TeamDashboard } from "@/components/TeamDashboard";
import { PageHeader } from "@/components/PageHeader";
import { TeamNav } from "@/components/TeamNav";

export default function DashboardPage() {
  return (
    <main className="mx-auto flex max-w-5xl flex-col gap-6 px-4 pb-12">
      <PageHeader eyebrow="For our team" title="Team dashboard" />
      <TeamNav current="dashboard" />
      <Suspense fallback={<p>Loading…</p>}>
        <RequireSignIn>
          <TeamDashboard />
        </RequireSignIn>
      </Suspense>
    </main>
  );
}
