import type { ProjectStatus } from "@/lib/api";

/** What each stage means for the client, in plain words, with a colour and shape. */
export const STAGES: Record<ProjectStatus, { label: string; next: string; tone: string; mark: string }> = {
  interviewing: {
    label: "Telling us about it",
    next: "Keep going: record your idea and answer a few questions.",
    tone: "bg-brand-soft text-brand",
    mark: "●",
  },
  awaiting_client: {
    label: "Ready for you to check",
    next: "Your plan is ready. Have a look and approve it.",
    tone: "bg-warn-soft text-warn",
    mark: "◆",
  },
  awaiting_admin: {
    label: "With our team",
    next: "You approved it. Our team is reviewing it now.",
    tone: "bg-surface-2 text-ink-2",
    mark: "■",
  },
  sent_to_github: {
    label: "Being built",
    next: "Our developers are building it. Watch features get finished.",
    tone: "bg-ok-soft text-ok",
    mark: "▲",
  },
};

export function StatusPill({ status, onBand = false }: { status: ProjectStatus; onBand?: boolean }) {
  const stage = STAGES[status];
  // On the red band: a black pill, like the highlights in the design.
  const tone = onBand ? "bg-black text-white px-4 py-1.5 text-sm" : stage.tone;
  return (
    <span className={`pill ${tone}`}>
      <span aria-hidden>{stage.mark}</span>
      {stage.label}
    </span>
  );
}
