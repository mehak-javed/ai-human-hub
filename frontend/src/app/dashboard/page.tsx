import Link from "next/link";
import { Suspense } from "react";

import { Greeting } from "@/components/Greeting";
import { MyAccount } from "@/components/MyAccount";
import { ProjectList } from "@/components/ProjectList";
import { RequireSignIn } from "@/components/RequireSignIn";

export default function DashboardPage() {
  return (
    <main className="mx-auto flex max-w-3xl flex-col gap-8 px-4 py-10">
      <Suspense fallback={<p>Loading…</p>}>
        <RequireSignIn>
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="flex flex-col gap-1">
              <Greeting />
              <p className="text-ink-2">Here&apos;s where each of your projects is up to.</p>
            </div>
            <Link href="/projects/new" className="btn btn-primary">
              + New project
            </Link>
          </div>
          <section aria-labelledby="projects-heading" className="flex flex-col gap-3">
            <h2 id="projects-heading" className="sr-only">
              Your projects
            </h2>
            <ProjectList />
          </section>
          <section aria-labelledby="account-heading" className="flex flex-col gap-3">
            <h2 id="account-heading" className="text-lg font-semibold">
              Your details
            </h2>
            <MyAccount />
          </section>
        </RequireSignIn>
      </Suspense>
    </main>
  );
}
