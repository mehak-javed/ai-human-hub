import { ClerkProvider, Show, UserButton } from "@clerk/nextjs";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";

import { HeaderNav } from "@/components/HeaderNav";
import { Logo } from "@/components/Logo";

import "./globals.css";

export const metadata: Metadata = {
  title: "AI Human Hub",
  description: "Describe your project by voice. We turn it into a clear plan you approve before anything is built.",
};

// Clerk's sign-in forms in our colours and shapes.
const clerkAppearance = {
  variables: {
    colorPrimary: "#c2410c",
    colorText: "#17120f",
    borderRadius: "1rem",
    fontFamily: "ui-sans-serif, system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="relative isolate flex min-h-screen flex-col antialiased">
        {/* Our own sign-in and sign-up pages; signed-in people land on their projects. */}
        <ClerkProvider
          signInUrl="/sign-in"
          signUpUrl="/sign-up"
          signInFallbackRedirectUrl="/dashboard"
          signUpFallbackRedirectUrl="/dashboard"
          appearance={clerkAppearance}
        >
          {/* The red band behind the header and each page's title. */}
          <div aria-hidden className="top-band pointer-events-none absolute inset-x-0 top-0 -z-10" />
          <header className="relative z-20">
            <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-5">
              <Link href="/" aria-label="AI Human Hub, home" className="text-white">
                <Logo />
              </Link>
              <nav className="flex items-center gap-1 text-sm font-medium sm:gap-2">
                <Suspense>
                  <Show when="signed-out">
                    <Link
                      href="/privacy"
                      className="hidden rounded-full px-4 py-2 text-white/85 hover:bg-white/10 hover:text-white sm:inline"
                    >
                      Privacy
                    </Link>
                    {/* No public sign-up: clients join from their invitation email (A1). */}
                    <Link href="/sign-in" className="btn btn-light px-5 py-2 text-sm whitespace-nowrap">
                      Sign in
                    </Link>
                  </Show>
                  <Show when="signed-in">
                    <HeaderNav />
                    <span className="ml-2 flex h-10 w-10 items-center justify-center rounded-full bg-white/15">
                      <UserButton />
                    </span>
                  </Show>
                </Suspense>
              </nav>
            </div>
          </header>
          <div className="flex-1">{children}</div>
          <footer className="border-t border-line">
            <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-2 px-4 py-8 text-sm text-ink-3 sm:flex-row">
              <span>Your words, turned into a plan our team builds.</span>
              <Link href="/privacy" className="underline-offset-4 hover:text-ink hover:underline">
                Privacy notice
              </Link>
            </div>
          </footer>
        </ClerkProvider>
      </body>
    </html>
  );
}
