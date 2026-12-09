import { SignUp } from "@clerk/nextjs";
import Image from "next/image";
import { Suspense } from "react";

// Invitation emails link here (ADR 0013). Clerk's form reads the invitation
// from the link, so the email is already filled in. Without an invitation,
// sign-up is closed and the form says so.
export default function SignUpPage() {
  return (
    <main className="mx-auto flex max-w-md flex-col items-center gap-6 px-4 pt-6 pb-14">
      <div className="flex flex-col items-center gap-1 text-center text-white">
        <Image src="/brand/mark.png" alt="" width={96} height={96} priority className="mb-2 h-24 w-24 drop-shadow-xl" />
        <h1 className="text-4xl font-bold tracking-tight">Welcome!</h1>
        <p className="text-white/90">Create your account, then tell us about your project.</p>
      </div>
      {/* Clerk's form reads the URL, so it renders inside Suspense. */}
      <Suspense fallback={<p role="status">Loading…</p>}>
        <SignUp />
      </Suspense>
    </main>
  );
}
