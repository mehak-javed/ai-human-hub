import { SignUp } from "@clerk/nextjs";
import { Suspense } from "react";

// Invitation emails link here (ADR 0013). Clerk's form reads the invitation
// from the link, so the email is already filled in. Without an invitation,
// sign-up is closed and the form says so.
export default function SignUpPage() {
  return (
    <main className="mx-auto flex max-w-md flex-col items-center gap-4 px-4 py-12">
      <p className="text-center text-neutral-600 dark:text-neutral-300">
        Welcome! Create your account to tell us about your project.
      </p>
      {/* Clerk's form reads the URL, so it renders inside Suspense. */}
      <Suspense fallback={<p role="status">Loading…</p>}>
        <SignUp />
      </Suspense>
    </main>
  );
}
