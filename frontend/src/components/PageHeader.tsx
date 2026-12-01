import Link from "next/link";
import type { ReactNode } from "react";

/** A page's title, written in white on the red band. */
export function PageHeader({
  title,
  eyebrow,
  subtitle,
  back,
  actions,
}: {
  title: ReactNode;
  eyebrow?: ReactNode;
  subtitle?: ReactNode;
  back?: { href: string; label: string };
  actions?: ReactNode;
}) {
  return (
    <header className="flex flex-col gap-3 pt-6 pb-2 text-white">
      {back && (
        <Link href={back.href} className="w-fit text-sm font-medium text-white/85 hover:text-white">
          ← {back.label}
        </Link>
      )}
      {eyebrow && <p className="text-white/85">{eyebrow}</p>}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <h1 className="text-4xl font-bold tracking-tight text-balance sm:text-5xl">{title}</h1>
        {actions}
      </div>
      {subtitle && <div className="text-white/85">{subtitle}</div>}
    </header>
  );
}
