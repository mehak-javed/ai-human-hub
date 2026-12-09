import Link from "next/link";
import { Suspense } from "react";

import { Greeting } from "@/components/Greeting";
import { MyAccount } from "@/components/MyAccount";
import { Notifications } from "@/components/Notifications";
import { PageHeader } from "@/components/PageHeader";
import { ProjectList } from "@/components/ProjectList";
import { RequireSignIn } from "@/components/RequireSignIn";

export default function DashboardPage() {
  return (
    <main className="mx-auto flex max-w-6xl flex-col gap-8 px-4 pb-12">
      <Suspense fallback={<p className="pt-6 text-white">Loading…</p>}>
        <RequireSignIn>
          <PageHeader
            eyebrow="See where each of your projects is up to"
            title={<Greeting />}
            actions={
              <Link href="/projects/new" className="btn btn-light px-6">
                + New project
              </Link>
            }
          />
          <Notifications />
          <ProjectList />
          <section aria-labelledby="account-heading" className="flex flex-col gap-3">
            <h2 id="account-heading" className="text-2xl font-bold tracking-tight">
              Your details
            </h2>
            <MyAccount />
          </section>
        </RequireSignIn>
      </Suspense>
    </main>
  );
}
