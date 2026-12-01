import Link from "next/link";
import { Suspense } from "react";

import { NewProjectForm } from "@/components/NewProjectForm";
import { RequireSignIn } from "@/components/RequireSignIn";

export default function NewProjectPage() {
  return (
    <main className="mx-auto flex max-w-2xl flex-col gap-6 px-4 py-10">
      <header className="flex flex-col gap-2">
        <Link href="/dashboard" className="text-sm font-medium text-ink-3 hover:text-brand">
          ← My projects
        </Link>
        <h1 className="text-3xl font-bold tracking-tight">Start a new project</h1>
        <p className="text-ink-2">Give it a name. Next, you&apos;ll tell us about it by voice.</p>
      </header>
      <Suspense fallback={<p>Loading…</p>}>
        <RequireSignIn>
          <NewProjectForm />
        </RequireSignIn>
      </Suspense>
    </main>
  );
}
