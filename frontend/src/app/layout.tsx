import { ClerkProvider, Show, UserButton } from "@clerk/nextjs";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";

import { AdminLink } from "@/components/AdminLink";
import { Logo } from "@/components/Logo";

import "./globals.css";

export const metadata: Metadata = {
  title: "AI Human Hub",
  description: "Describe your project by voice. We turn it into a clear plan you approve before anything is built.",
};

// Clerk's sign-in forms in our colours and shapes.
const clerkAppearance = {
  variables: {
    colorPrimary: "#4f46e5",
    borderRadius: "0.75rem",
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
      <body className="flex min-h-screen flex-col antialiased">
        {/* Our own sign-in and sign-up pages; signed-in people land on their projects. */}
        <ClerkProvider
          signInUrl="/sign-in"
          signUpUrl="/sign-up"
          signInFallbackRedirectUrl="/dashboard"
          signUpFallbackRedirectUrl="/dashboard"
          appearance={clerkAppearance}
        >
          <header className="sticky top-0 z-20 border-b border-line bg-canvas/85 backdrop-blur">
            <div className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-4 py-3">
              <Link href="/" aria-label="AI Human Hub, home">
                <Logo />
              </Link>
              <nav className="flex items-center gap-4 text-sm font-medium text-ink-2">
                <Suspense>
                  <Show when="signed-out">
                    <Link href="/privacy" className="hover:text-ink">
                      Privacy
                    </Link>
                    {/* No public sign-up: clients join from their invitation email (A1). */}
                    <Link href="/sign-in" className="btn btn-primary px-4 py-2 text-sm">
                      Sign in
                    </Link>
                  </Show>
                  <Show when="signed-in">
                    <Link href="/dashboard" className="hover:text-ink">
                      My projects
                    </Link>
                    <AdminLink />
                    <UserButton />
                  </Show>
                </Suspense>
              </nav>
            </div>
          </header>
          <div className="flex-1">{children}</div>
          <footer className="border-t border-line">
            <div className="mx-auto flex max-w-5xl flex-col items-center justify-between gap-2 px-4 py-6 text-sm text-ink-3 sm:flex-row">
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
