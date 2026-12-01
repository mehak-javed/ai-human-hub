import { Suspense } from "react";

import { NewProjectForm } from "@/components/NewProjectForm";
import { PageHeader } from "@/components/PageHeader";
import { RequireSignIn } from "@/components/RequireSignIn";

export default function NewProjectPage() {
  return (
    <main className="mx-auto flex max-w-2xl flex-col gap-6 px-4 pb-12">
      <PageHeader
        back={{ href: "/dashboard", label: "My projects" }}
        title="Start a new project"
        subtitle="Give it a name. Next, you'll tell us about it by voice."
      />
      <Suspense fallback={<p className="text-white">Loading…</p>}>
        <RequireSignIn>
          <NewProjectForm />
        </RequireSignIn>
      </Suspense>
    </main>
  );
}
