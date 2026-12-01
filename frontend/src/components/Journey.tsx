import type { ProjectStatus } from "@/lib/api";

const STEPS: { label: string; status: ProjectStatus | "done" }[] = [
  { label: "Tell us", status: "interviewing" },
  { label: "Check your plan", status: "awaiting_client" },
  { label: "Our team reviews", status: "awaiting_admin" },
  { label: "Being built", status: "sent_to_github" },
];
const ORDER: ProjectStatus[] = ["interviewing", "awaiting_client", "awaiting_admin", "sent_to_github"];

/** Where the project is in its journey: done steps, the current one, what's ahead. */
export function Journey({ status }: { status: ProjectStatus }) {
  const current = ORDER.indexOf(status);
  return (
    <nav aria-label="Project progress" className="card p-4 sm:p-5">
      <ol className="grid grid-cols-4 gap-2">
        {STEPS.map((step, index) => {
          const done = index < current;
          const here = index === current;
          return (
            <li key={step.label} aria-current={here ? "step" : undefined} className="flex flex-col items-center gap-2 text-center">
              <div className="flex w-full items-center">
                <span className={`h-0.5 flex-1 ${index === 0 ? "opacity-0" : done || here ? "bg-brand" : "bg-line"}`} />
                <span
                  className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-sm font-bold ${
                    done ? "bg-brand text-on-brand" : here ? "bg-brand-soft text-brand ring-2 ring-brand" : "bg-surface-2 text-ink-3"
                  }`}
                >
                  {done ? "✓" : index + 1}
                </span>
                <span className={`h-0.5 flex-1 ${index === STEPS.length - 1 ? "opacity-0" : done ? "bg-brand" : "bg-line"}`} />
              </div>
              <span className={`text-xs sm:text-sm ${here ? "font-semibold text-ink" : "text-ink-3"}`}>
                {step.label}
                {done && <span className="sr-only"> (done)</span>}
                {here && <span className="sr-only"> (you are here)</span>}
              </span>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
