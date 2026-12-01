"use client";

import { useUser } from "@clerk/nextjs";

/** "Welcome back, Sam". The name comes from the sign-in service. */
export function Greeting() {
  const { user } = useUser();
  const name = user?.firstName;
  return <h1 className="text-3xl font-bold tracking-tight">{name ? `Welcome back, ${name}` : "Your projects"}</h1>;
}
