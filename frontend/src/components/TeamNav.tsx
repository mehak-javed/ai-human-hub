import Link from "next/link";

/** Switch between the team's pages. */
export function TeamNav({ current }: { current: "review" | "dashboard" | "audit" | "invite" }) {
  const item = (href: string, label: string, active: boolean) => (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={`rounded-full px-4 py-2 transition ${
        active ? "bg-white text-[#17120f] shadow" : "bg-white/15 text-white hover:bg-white/25"
      }`}
    >
      {label}
    </Link>
  );
  return (
    <nav className="flex flex-wrap gap-2 text-sm font-medium">
      {item("/admin", "Projects to review", current === "review")}
      {item("/admin/dashboard", "Dashboard", current === "dashboard")}
      {item("/admin/audit", "Audit log", current === "audit")}
      {item("/admin/invite", "Invite clients", current === "invite")}
    </nav>
  );
}
