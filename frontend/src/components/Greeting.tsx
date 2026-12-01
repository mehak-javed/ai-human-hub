"use client";

import { useUser } from "@clerk/nextjs";

/** "Welcome back, Sam!" The name comes from the sign-in service. */
export function Greeting() {
  const { user } = useUser();
  const name = user?.firstName;
  return <>{name ? `Welcome back, ${name}!` : "Welcome back!"}</>;
}
