import { Suspense } from "react";

import { AdminProjectList } from "@/components/AdminProjectList";
import { RequireSignIn } from "@/components/RequireSignIn";
import { PageHeader } from "@/components/PageHeader";
import { TeamNav } from "@/components/TeamNav";

export default function AdminPage() {
  return (
    <main className="mx-auto flex max-w-5xl flex-col gap-6 px-4 pb-12">
      <PageHeader eyebrow="For our team" title="Team review" />
      <TeamNav current="review" />
      <Suspense fallback={<p>Loading…</p>}>
        <RequireSignIn>
          <AdminProjectList />
        </RequireSignIn>
      </Suspense>
    </main>
  );
}
