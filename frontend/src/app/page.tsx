import { Show } from "@clerk/nextjs";
import Image from "next/image";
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
    text: "Our AI turns what you said into a clear list of features. Change anything that isn't right, then approve it.",
    icon: "M9 11l3 3 8-8M20 12v6a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h9",
  },
  {
    title: "Watch it being built",
    text: "Our team reviews it and starts building. You see each feature ticked off as it's finished.",
    icon: "M4 19h16M7 15l3-4 3 2 4-6",
  },
];

const PROMISES = [
  { figure: "0", unit: "", title: "Recordings kept", text: "Your voice is turned into text, then the audio is deleted straight away." },
  { figure: "100", unit: "%", title: "Your approval", text: "Nothing reaches our developers until you've checked and approved your plan." },
  { figure: "1", unit: " click", title: "To delete it all", text: "Remove your project and everything you told us, whenever you like." },
];

// The illustration in the hero: what a finished plan looks like.
const SAMPLE = [
  { done: true, text: "Customers order a cake online" },
  { done: true, text: "Pick a collection day and time" },
  { done: false, text: "Pay by card or in the shop" },
];

function Icon({ path }: { path: string }) {
  return (
    <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-soft text-brand">
      <svg viewBox="0 0 24 24" aria-hidden className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d={path} />
      </svg>
    </span>
  );
}

export default function Home() {
  return (
    <main className="home-hero mx-auto max-w-6xl px-4">
      {/* Hero, on the red band */}
      <section className="grid items-center gap-10 pt-10 pb-16 lg:grid-cols-[1.15fr_1fr] lg:pt-16">
        <div className="flex flex-col gap-6 text-white">
          <p className="text-white/90">Websites and apps for small businesses</p>
          <h1 className="text-5xl font-bold tracking-tight text-balance sm:text-7xl">
            Talk about your idea. We&apos;ll build the plan.
          </h1>
          <p className="max-w-xl text-lg text-white">
            Describe what you need in your own words. You get a clear plan to check and approve, and our
            team builds exactly that.
          </p>
          <Suspense>
            <Show when="signed-in">
              <Link href="/dashboard" className="btn btn-light w-fit px-7 py-3.5 text-base">
                Go to my projects →
              </Link>
            </Show>
            <Show when="signed-out">
              <div className="flex flex-wrap items-center gap-3">
                <Link href="/sign-in" className="btn btn-light px-7 py-3.5 text-base">
                  Sign in to your project
                </Link>
                <span className="text-sm text-white">New here? We&apos;ll email you an invitation.</span>
              </div>
            </Show>
          </Suspense>
        </div>

        {/* A frosted card: a peek at a finished plan, with our robot waving from its corner */}
        <div aria-hidden className="relative mx-auto mt-10 w-full max-w-md lg:mt-0">
          <Image
            src="/brand/mark.png"
            alt=""
            width={128}
            height={128}
            priority
            className="absolute -top-16 -left-4 z-10 h-28 w-28 -rotate-6 drop-shadow-2xl sm:-left-10 sm:h-32 sm:w-32"
          />
          <div className="absolute inset-x-6 -top-4 h-full rounded-[1.75rem] bg-white/10" />
          <div className="absolute inset-x-3 -top-2 h-full rounded-[1.75rem] bg-white/15" />
          <div className="relative flex flex-col gap-5 rounded-[1.75rem] border border-white/30 bg-white/20 p-6 text-white shadow-2xl backdrop-blur-md">
            <div className="flex items-center justify-between text-sm text-white/90">
              <span className="pl-16 sm:pl-20">Bakery website</span>
              <span className="rounded-full bg-black px-3 py-1 text-xs font-semibold text-white">↗ Being built</span>
            </div>
            <p className="figure text-5xl">
              8<span className="text-white/60"> / 12</span>
            </p>
            <p className="-mt-3 text-sm text-white/90">features built</p>
            <ul className="flex flex-col gap-2">
              {SAMPLE.map((item) => (
                <li key={item.text} className="flex items-center gap-3 rounded-2xl bg-white/90 px-4 py-3 text-sm text-[#17120f]">
                  <span className={`flex h-6 w-6 items-center justify-center rounded-full text-xs font-bold ${item.done ? "bg-[#e6f6ee] text-[#047857]" : "bg-[#f5eee8] text-[#736a63]"}`}>
                    {item.done ? "✓" : "…"}
                  </span>
                  {item.text}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      {/* How it works: white cards overlapping the bottom of the band */}
      <section aria-labelledby="how-heading" className="pb-6">
        <h2 id="how-heading" className="sr-only">
          How it works
        </h2>
        <ol className="grid gap-4 md:grid-cols-3">
          {STEPS.map((step, index) => (
            <li key={step.title} className="card flex flex-col gap-4 p-7">
              <div className="flex items-center justify-between">
                <Icon path={step.icon} />
                <span className="figure text-4xl text-line-strong">0{index + 1}</span>
              </div>
              <h3 className="text-xl font-semibold">{step.title}</h3>
              <p className="text-ink-2">{step.text}</p>
            </li>
          ))}
        </ol>
      </section>

      {/* Promises, as big figures */}
      <section aria-labelledby="trust-heading" className="py-12">
        <h2 id="trust-heading" className="mb-6 text-center text-3xl font-bold tracking-tight">
          Built around you, and your privacy
        </h2>
        <div className="grid gap-4 md:grid-cols-3">
          {PROMISES.map((promise) => (
            <div key={promise.title} className="card flex flex-col gap-2 p-7">
              <p className="figure text-5xl">
                {promise.figure}
                <span className="text-ink-3">{promise.unit}</span>
              </p>
              <p className="font-semibold">{promise.title}</p>
              <p className="text-ink-2">{promise.text}</p>
            </div>
          ))}
        </div>
        <p className="mt-6 text-center text-sm text-ink-3">
          Names, emails and phone numbers are hidden before our AI reads anything. Read exactly what we keep in
          our{" "}
          <Link href="/privacy" className="font-semibold text-brand underline-offset-4 hover:underline">
            privacy notice
          </Link>
          .
        </p>
      </section>
    </main>
  );
}
