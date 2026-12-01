import { Show } from "@clerk/nextjs";
import Link from "next/link";
import { Suspense } from "react";

export default function Home() {
  return (
    <main className="mx-auto flex min-h-screen max-w-2xl flex-col justify-center gap-6 px-4">
      <h1 className="text-3xl font-semibold">AI Human Hub</h1>
      <p className="text-lg text-neutral-600 dark:text-neutral-300">
        Describe your project by voice. We turn it into clear user stories that you approve
        before anything reaches the development team.
      </p>
      <Suspense>
        <Show when="signed-in">
          <Link href="/dashboard" className="self-start rounded-md bg-neutral-900 px-4 py-2 font-medium text-white dark:bg-white dark:text-neutral-900">
            Go to your projects
          </Link>
        </Show>
        <Show when="signed-out">
          <div className="flex flex-col gap-3">
            <Link href="/sign-in" className="self-start rounded-md bg-neutral-900 px-4 py-2 font-medium text-white dark:bg-white dark:text-neutral-900">
              Sign in
            </Link>
            <p className="text-sm text-neutral-600 dark:text-neutral-300">
              New here? We&apos;ll send you an invitation by email: use the link in it to create your
              account.
            </p>
          </div>
        </Show>
      </Suspense>
    </main>
  );
}
