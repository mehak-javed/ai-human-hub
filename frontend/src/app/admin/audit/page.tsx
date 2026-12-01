import { Suspense } from "react";

import { AuditLog } from "@/components/AuditLog";
import { RequireSignIn } from "@/components/RequireSignIn";
import { PageHeader } from "@/components/PageHeader";
import { TeamNav } from "@/components/TeamNav";

export default function AuditPage() {
  return (
    <main className="mx-auto flex max-w-5xl flex-col gap-6 px-4 pb-12">
      <PageHeader eyebrow="For our team" title="Audit log" />
      <TeamNav current="audit" />
      <Suspense fallback={<p>Loading…</p>}>
        <RequireSignIn>
          <AuditLog />
        </RequireSignIn>
      </Suspense>
    </main>
  );
}
