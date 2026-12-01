import { Show } from "@clerk/nextjs";
import Link from "next/link";
import { Suspense } from "react";

const STEPS = [
  {
    title: "Tell us your idea",
    text: "Press record and talk, the way you'd explain it to a friend. No forms, no technical words.",
    icon: "M12 3a3 3 0 0 0-3 3v6a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3Zm7 9a7 7 0 0 1-14 0m7 7v3",
  },
  {
    title: "Check your plan",
    text: "Our AI turns what you said into a clear list of features. You change anything that isn't right, then approve it.",
    icon: "M9 11l3 3 8-8M20 12v6a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h9",
  },
  {
    title: "Watch it being built",
    text: "Our team reviews it and starts building. You can see each feature being finished as it happens.",
    icon: "M4 19h16M7 15l3-4 3 2 4-6",
  },
];

const PROMISES = [
  {
    title: "Your details stay private",
    text: "Names, emails, phone numbers and addresses are hidden before our AI reads anything.",
  },
  {
    title: "Nothing happens without you",
    text: "You approve your plan before our team sees it, and our team checks it again before building.",
  },
  {
    title: "Delete it any time",
    text: "One click removes your project and everything you told us. We never keep your recordings.",
  },
];

function Icon({ path }: { path: string }) {
  return (
    <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-brand-soft text-brand">
      <svg viewBox="0 0 24 24" aria-hidden className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d={path} />
      </svg>
    </span>
  );
}

export default function Home() {
  return (
    <main>
      {/* Hero */}
      <section className="relative overflow-hidden">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-x-0 -top-40 mx-auto h-96 max-w-3xl rounded-full bg-brand opacity-15 blur-3xl"
        />
        <div className="relative mx-auto flex max-w-3xl flex-col items-center gap-6 px-4 pt-20 pb-16 text-center sm:pt-28">
          <span className="pill bg-brand-soft text-brand">For small businesses with a big idea</span>
          <h1 className="text-4xl font-bold tracking-tight text-balance sm:text-6xl">
            Talk about your idea.
            <br />
            <span className="text-brand">We&apos;ll turn it into a plan.</span>
          </h1>
          <p className="max-w-xl text-lg text-pretty text-ink-2">
            Describe the website or app you need in your own words. You&apos;ll get a clear plan to check and
            approve, and our team builds exactly that.
          </p>
          <Suspense>
            <Show when="signed-in">
              <Link href="/dashboard" className="btn btn-primary px-6 py-3 text-base">
                Go to my projects →
              </Link>
            </Show>
            <Show when="signed-out">
              <div className="flex flex-col items-center gap-3">
                <Link href="/sign-in" className="btn btn-primary px-6 py-3 text-base">
                  Sign in to your project
                </Link>
                <p className="text-sm text-ink-3">New here? We&apos;ll email you an invitation to get started.</p>
              </div>
            </Show>
          </Suspense>
        </div>
      </section>

      {/* How it works */}
      <section aria-labelledby="how-heading" className="mx-auto max-w-5xl px-4 py-12">
        <h2 id="how-heading" className="text-center text-2xl font-bold tracking-tight sm:text-3xl">
          How it works
        </h2>
        <ol className="mt-8 grid gap-4 sm:grid-cols-3">
          {STEPS.map((step, index) => (
            <li key={step.title} className="card flex flex-col gap-3 p-6">
              <div className="flex items-center justify-between">
                <Icon path={step.icon} />
                <span className="text-sm font-semibold text-ink-3">Step {index + 1}</span>
              </div>
              <h3 className="text-lg font-semibold">{step.title}</h3>
              <p className="text-ink-2">{step.text}</p>
            </li>
          ))}
        </ol>
      </section>

      {/* Promises */}
      <section aria-labelledby="trust-heading" className="mx-auto max-w-5xl px-4 py-12">
        <div className="card grid gap-8 p-8 sm:grid-cols-3 sm:p-10">
          <h2 id="trust-heading" className="sr-only">
            Our promises
          </h2>
          {PROMISES.map((promise) => (
            <div key={promise.title} className="flex flex-col gap-2">
              <span className="flex items-center gap-2 font-semibold">
                <span aria-hidden className="flex h-6 w-6 items-center justify-center rounded-full bg-ok-soft text-sm text-ok">
                  ✓
                </span>
                {promise.title}
              </span>
              <p className="text-ink-2">{promise.text}</p>
            </div>
          ))}
        </div>
        <p className="mt-6 text-center text-sm text-ink-3">
          Read exactly what we keep and why in our{" "}
          <Link href="/privacy" className="font-medium text-brand underline-offset-4 hover:underline">
            privacy notice
          </Link>
          .
        </p>
      </section>
    </main>
  );
}
