"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import { getMe } from "@/lib/api";
import { useApi } from "@/lib/useApi";

/** Pill navigation on the red band; the current page has a soft white pill. */
export function HeaderNav() {
  const pathname = usePathname();
  const me = useApi(getMe);
  const links = [{ href: "/dashboard", label: "My projects", active: pathname === "/dashboard" || pathname.startsWith("/projects") }];
  // The API decides who is an admin; this only hides a link the others couldn't use.
  if (me.kind === "loaded" && me.data.role === "admin") {
    links.push({ href: "/admin", label: "Team review", active: pathname.startsWith("/admin") });
  }
  return (
    <>
      {links.map((link) => (
        <Link
          key={link.href}
          href={link.href}
          aria-current={link.active ? "page" : undefined}
          className={`rounded-full px-3 py-2 whitespace-nowrap transition sm:px-4 ${
            link.active ? "bg-white/20 text-white" : "text-white/85 hover:bg-white/10 hover:text-white"
          }`}
        >
          {link.label}
        </Link>
      ))}
    </>
  );
}
