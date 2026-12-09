"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";

import { getMe, getNotifications } from "@/lib/api";
import { useApi } from "@/lib/useApi";

/** Pill navigation on the red band; the current page has a soft white pill. */
export function HeaderNav() {
  const pathname = usePathname();
  const me = useApi(getMe);
  const news = useApi(getNotifications);
  // Cleared at once when "Mark all as read" is pressed on the dashboard.
  const [cleared, setCleared] = useState(false);
  useEffect(() => {
    const clear = () => setCleared(true);
    window.addEventListener("notifications-read", clear);
    return () => window.removeEventListener("notifications-read", clear);
  }, []);
  const unread = news.kind === "loaded" && !cleared ? news.data.unread : 0;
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
      <Link
        href="/dashboard#updates"
        aria-label={unread ? `Updates: ${unread} new` : "Updates"}
        className="relative flex h-10 w-10 items-center justify-center rounded-full text-white/90 transition hover:bg-white/10 hover:text-white"
      >
        <svg viewBox="0 0 24 24" aria-hidden className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9M10.3 21a1.94 1.94 0 0 0 3.4 0" />
        </svg>
        {unread > 0 && (
          <span className="absolute -top-0.5 -right-0.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-white px-1 text-xs font-bold text-[#c2300f]">
            {unread}
          </span>
        )}
      </Link>
    </>
  );
}
