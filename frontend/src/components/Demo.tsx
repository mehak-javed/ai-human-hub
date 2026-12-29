"use client";

import { useCallback, useState } from "react";

import { anotherTheme, THEMES } from "@/components/demo-themes";
import { DemoView } from "@/components/DemoView";
import { buttonClass, ErrorText, inputClass, primaryClass, useAction } from "@/components/story-ui";
import { drawDemo, getDemo, type Project, setDemoTheme } from "@/lib/api";
import { useApi } from "@/lib/useApi";

/**
 * AI8, C12: see the plan as a clickable demo before approving it.
 *
 * Drawn when the client asks, not by itself: it's the AI's longest answer,
 * and the data summary is already being written when the stories appear.
 */
export function Demo({ project, planVersion }: { project: Project; planVersion: number }) {
  const reviewing = project.status === "awaiting_client";
  const [version, setVersion] = useState(0);
  const load = useCallback(
    (token: string, signal: AbortSignal) => getDemo(token, project.id, signal),
    // Reload when the demo, the stories or the stage changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [project.id, project.status, planVersion, version],
  );
  const state = useApi(load);
  // The look just picked, shown while it's being saved.
  const [picked, setPicked] = useState<string | null>(null);
  const [note, setNote] = useState("");
  const draw = useAction();
  const restyle = useAction();

  const saved = state.kind === "loaded" ? state.data.demo : null;
  // Nothing to show before the plan exists, or once it's approved without a demo.
  if (project.status === "interviewing" || state.kind === "loading" || (!saved && !reviewing)) return null;

  const demo = saved && { ...saved, theme: picked ?? saved.theme };
  const start = (change = "") =>
    draw.run(async (token) => {
      await drawDemo(token, project.id, change);
      setNote("");
      setVersion((v) => v + 1);
    });

  const waiting = draw.busy && (
    <p role="status" className="text-sm text-ink-2">
      Our AI is drawing your screens. This can take up to a minute.
    </p>
  );

  return (
    <section aria-labelledby="demo-heading" className="flex flex-col gap-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="flex flex-col gap-1">
          <h2 id="demo-heading" className="text-2xl font-bold tracking-tight">
            See your demo
          </h2>
          <p className="max-w-2xl text-ink-2">
            {demo
              ? "Click around, just like the real thing. It's a sketch with made-up examples, so the finished one will look different. Nothing you type here is saved."
              : "Your plan is ready. See it as screens you can click through, so you know what would be built."}
          </p>
        </div>
        {demo && reviewing && (
          <button
            type="button"
            disabled={restyle.busy}
            className={buttonClass}
            onClick={() => {
              const theme = anotherTheme(demo.theme);
              setPicked(theme);
              restyle.run((token) => setDemoTheme(token, project.id, theme).then(() => undefined));
            }}
          >
            <span aria-hidden>🎨</span> Try another look
          </button>
        )}
      </div>
      {demo && <span role="status" className="sr-only">{`Look: ${THEMES[demo.theme]?.label ?? ""}`}</span>}
      <ErrorText error={restyle.error} />

      {demo ? (
        <DemoView demo={demo} name={project.name} startOn={project.project_type === "app" ? "phone" : "computer"} />
      ) : (
        <div className="flex flex-col items-start gap-3">
          <button type="button" disabled={draw.busy} onClick={() => start()} className={primaryClass}>
            {draw.busy ? "Drawing…" : "Show me a demo"}
          </button>
          {waiting}
          <ErrorText error={draw.error} />
        </div>
      )}

      {demo && reviewing && (
        <form
          onSubmit={(event) => {
            event.preventDefault();
            start(note.trim());
          }}
          className="card flex flex-col gap-2 p-4 text-sm"
        >
          <label className="flex flex-col gap-1">
            <span className="font-semibold">Want something different?</span>
            Tell us what to change, for example &quot;Show the cakes with prices first&quot;. This only changes the demo. To
            change what gets built, change your plan below.
            <textarea value={note} onChange={(e) => setNote(e.target.value)} rows={2} maxLength={1000} className={inputClass} />
          </label>
          <button type="submit" disabled={draw.busy || !note.trim()} className={`${buttonClass} self-start`}>
            {draw.busy ? "Drawing…" : "Update the demo"}
          </button>
          {waiting}
          <ErrorText error={draw.error} />
        </form>
      )}
    </section>
  );
}
