/** The mark: a speech bubble holding a sound wave. Your words, turned into a plan. */
export function Logo({ className = "" }: { className?: string }) {
  return (
    <span className={`inline-flex items-center gap-2 font-semibold tracking-tight ${className}`}>
      <svg viewBox="0 0 32 32" aria-hidden className="h-8 w-8 shrink-0">
        <rect width="32" height="32" rx="9" fill="var(--brand)" />
        <path
          d="M9 10.5h14a2.5 2.5 0 0 1 2.5 2.5v6a2.5 2.5 0 0 1-2.5 2.5h-6.5L12 25v-3.5H9A2.5 2.5 0 0 1 6.5 19v-6A2.5 2.5 0 0 1 9 10.5Z"
          fill="var(--on-brand)"
        />
        <path
          d="M11 16h1.2M13.6 14v4M16 13v6M18.4 14.5v3M20.8 16h0.2"
          stroke="var(--brand)"
          strokeWidth="1.6"
          strokeLinecap="round"
        />
      </svg>
      <span>AI Human Hub</span>
    </span>
  );
}
