import { ClerkProvider, Show, UserButton } from "@clerk/nextjs";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";

import { AdminLink } from "@/components/AdminLink";

import "./globals.css";

export const metadata: Metadata = {
  title: "AI Human Hub",
  description: "Turn a spoken project brief into approved user stories.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="antialiased">
        {/* Our own sign-in and sign-up pages; signed-in people land on their projects. */}
        <ClerkProvider
          signInUrl="/sign-in"
          signUpUrl="/sign-up"
          signInFallbackRedirectUrl="/dashboard"
          signUpFallbackRedirectUrl="/dashboard"
        >
          <header className="flex items-center justify-between border-b border-neutral-200 px-4 py-3 dark:border-neutral-800">
            <Link href="/" className="font-semibold">
              AI Human Hub
            </Link>
            <nav className="flex items-center gap-3 text-sm">
              <Suspense>
                <Show when="signed-out">
                  <Link href="/privacy">Privacy</Link>
                  {/* No public sign-up: clients join from their invitation email (A1). */}
                  <Link href="/sign-in" className="font-medium underline">
                    Sign in
                  </Link>
                </Show>
                <Show when="signed-in">
                  <Link href="/dashboard">Dashboard</Link>
                  <AdminLink />
                  <UserButton />
                </Show>
              </Suspense>
            </nav>
          </header>
          {children}
          <footer className="border-t border-neutral-200 px-4 py-6 text-center text-sm text-neutral-500 dark:border-neutral-800">
            <Link href="/privacy" className="underline">
              Privacy notice
            </Link>
          </footer>
        </ClerkProvider>
      </body>
    </html>
  );
}