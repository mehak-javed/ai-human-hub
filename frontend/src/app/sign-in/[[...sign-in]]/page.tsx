import { SignIn } from "@clerk/nextjs";
import { Suspense } from "react";

// Our own sign-in page, so clients never leave our site for Clerk's.
export default function SignInPage() {
  return (
    <main className="mx-auto flex max-w-md flex-col items-center gap-4 px-4 py-12">
      {/* Clerk's form reads the URL, so it renders inside Suspense. */}
      <Suspense fallback={<p role="status">Loading…</p>}>
        <SignIn />
      </Suspense>
    </main>
  );
}
