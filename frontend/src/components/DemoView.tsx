"use client";

import { type CSSProperties, useEffect, useRef, useState } from "react";

import { DEFAULT_THEME, type DemoTheme, THEMES } from "@/components/demo-themes";
import type { Demo, DemoSection } from "@/lib/api";

type Device = "computer" | "phone";

/**
 * AI8: the clickable demo, in a browser window or a phone.
 *
 * The AI only chose blocks and words; everything here is ours, so a demo
 * can't contain code. Nothing typed into it is sent or saved. Layouts use
 * container queries, so the phone view is what a phone would really show.
 */
export function DemoView({ demo, name, startOn }: { demo: Demo; name: string; startOn: Device }) {
  const [current, setCurrent] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const [device, setDevice] = useState<Device>(startOn);
  const frame = useRef<HTMLDivElement>(null);
  const theme = THEMES[demo.theme] ?? DEFAULT_THEME;
  // A redrawn demo can have fewer screens than the one we were looking at.
  const index = Math.min(current, demo.screens.length - 1);
  const screen = demo.screens[index];
  // One screen can show several features, but only one is highlighted: the one
  // just picked, or the screen's first when it was opened from the demo's menu.
  const onScreen = demo.features.filter((f) => f.screen !== null && screen.story_ids.includes(f.story_id));
  const highlighted = (onScreen.find((f) => f.story_id === picked) ?? onScreen[0])?.story_id;
  const missing = demo.features.filter((f) => f.screen === null);

  const showFeature = (screenIndex: number) => {
    setCurrent(screenIndex);
    // On a small screen the demo is below this list, so bring it into view.
    if (!window.matchMedia("(min-width: 64rem)").matches) {
      frame.current?.scrollIntoView({ block: "start" });
    }
  };
  const open = (screenName: string) => {
    const target = demo.screens.findIndex((s) => s.name === screenName);
    if (target >= 0) setCurrent(target);
  };

  return (
    <div className="grid items-start gap-5 lg:grid-cols-[17rem_1fr]">
      <div className="flex flex-col gap-3">
        <h3 className="font-semibold">Pick a feature to see it</h3>
        <ul className="flex flex-col gap-2">
          {demo.features
            .filter((feature) => feature.screen !== null)
            .map((feature) => {
              const shown = feature.story_id === highlighted;
              return (
                <li key={feature.story_id}>
                  <button
                    type="button"
                    aria-pressed={shown}
                    onClick={() => {
                      setPicked(feature.story_id);
                      showFeature(feature.screen ?? 0);
                    }}
                    className={`w-full rounded-2xl border px-4 py-2.5 text-left text-sm transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand ${
                      shown
                        ? "border-brand bg-brand-soft font-medium text-ink"
                        : "border-line bg-surface text-ink-2 hover:border-brand"
                    }`}
                  >
                    {feature.goal.charAt(0).toUpperCase() + feature.goal.slice(1)}
                    {!shown && onScreen.includes(feature) && (
                      <span className="mt-0.5 block text-xs text-ink-3">Also on this screen</span>
                    )}
                  </button>
                </li>
              );
            })}
        </ul>
        {missing.length > 0 && (
          <div className="text-sm text-ink-3">
            <p>In your plan, but not in this demo:</p>
            <ul className="list-disc pl-5">
              {missing.map((feature) => (
                <li key={feature.story_id}>{feature.goal}</li>
              ))}
            </ul>
          </div>
        )}
      </div>

      <div ref={frame} className="flex min-w-0 scroll-mt-4 flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p aria-live="polite" className="text-sm text-ink-2">
            <strong className="text-ink">{screen.name}:</strong> {screen.summary}
          </p>
          <div role="group" aria-label="Show the demo on" className="hidden rounded-full border border-line bg-surface p-1 text-sm sm:flex">
            {(["computer", "phone"] as const).map((option) => (
              <button
                key={option}
                type="button"
                aria-pressed={device === option}
                onClick={() => setDevice(option)}
                className={`rounded-full px-3 py-1 font-medium capitalize ${
                  device === option ? "bg-ink text-canvas" : "text-ink-2 hover:text-ink"
                }`}
              >
                {option}
              </button>
            ))}
          </div>
        </div>
        <Frame device={device} name={name}>
          <App
            theme={theme}
            name={name}
            device={device}
            screens={demo.screens.map((s) => s.name)}
            current={index}
            onOpen={setCurrent}
          >
            {/* The key gives each screen fresh boxes and scrolls it to the top. */}
            <div key={`${demo.updated_at}-${index}`} className="flex flex-col gap-6 p-4 @xl:p-7">
              {screen.sections.map((section, i) => (
                <Section key={i} section={section} theme={theme} onOpen={open} />
              ))}
            </div>
          </App>
        </Frame>
      </div>
    </div>
  );
}

function Frame({ device, name, children }: { device: Device; name: string; children: React.ReactNode }) {
  if (device === "phone") {
    return (
      <div role="region" aria-label={`Demo of ${name}`} className="mx-auto w-full max-w-[390px] rounded-[2.75rem] bg-[#15110f] p-2.5 shadow-2xl ring-1 ring-white/15">
        <div className="h-[680px] overflow-hidden rounded-[2.2rem]">{children}</div>
      </div>
    );
  }
  return (
    <div role="region" aria-label={`Demo of ${name}`} className="overflow-hidden rounded-2xl border border-line-strong shadow-2xl">
      <div aria-hidden className="flex items-center gap-1.5 bg-[#2a2421] px-4 py-2.5">
        {["#ff6058", "#ffbd2e", "#28c940"].map((color) => (
          <span key={color} className="h-2.5 w-2.5 rounded-full" style={{ background: color }} />
        ))}
        <span className="mx-auto max-w-[60%] truncate rounded-full bg-white/10 px-4 py-0.5 text-xs text-white/75">{name}</span>
      </div>
      <div className="h-[620px]">{children}</div>
    </div>
  );
}

/** The client's app: its name, a menu and the screen that's open. */
function App({
  theme,
  name,
  device,
  screens,
  current,
  onOpen,
  children,
}: {
  theme: DemoTheme;
  name: string;
  device: Device;
  screens: string[];
  current: number;
  onOpen: (index: number) => void;
  children: React.ReactNode;
}) {
  const menuRef = useRef<HTMLElement>(null);
  // Keep the open screen's tab in sight when the menu is wider than the phone.
  useEffect(() => {
    const nav = menuRef.current;
    const tab = nav?.children[current] as HTMLElement | undefined;
    if (nav && tab) nav.scrollLeft = tab.offsetLeft - nav.offsetLeft - (nav.clientWidth - tab.offsetWidth) / 2;
  }, [current, device, theme]);

  const side = theme.menu === "side" && device === "computer";
  const tabs = theme.menu === "tabs" || device === "phone";
  const look = {
    background: theme.page,
    color: theme.ink,
    fontFamily: theme.font,
    "--d-card": theme.card,
    "--d-quiet": theme.quiet,
    "--d-line": theme.line,
    "--d-accent": theme.accent,
    "--d-on-accent": theme.onAccent,
    "--d-tint": theme.tint,
    "--d-radius": theme.radius,
  } as CSSProperties;

  const menu = (
    <nav
      ref={menuRef}
      aria-label="Demo screens"
      className={`flex gap-1 overflow-x-auto [scrollbar-width:none] ${side ? "@xl:flex-col" : ""}`}
    >
      {screens.map((screen, index) => {
        const here = index === current;
        return (
          <button
            key={screen}
            type="button"
            aria-current={here ? "page" : undefined}
            onClick={() => onOpen(index)}
            className={`shrink-0 px-3 py-1.5 text-left text-sm whitespace-nowrap ${here ? "font-semibold" : "text-(--d-quiet)"} ${
              tabs ? "border-b-2 py-2.5" : "rounded-(--d-radius)"
            }`}
            style={
              tabs
                ? { borderColor: here ? theme.accent : "transparent" }
                : here
                  ? { background: theme.tint }
                  : undefined
            }
          >
            {screen}
          </button>
        );
      })}
    </nav>
  );
  const brand = (
    <span className="flex min-w-0 items-center gap-2 text-lg font-bold">
      <span aria-hidden className="flex h-8 w-8 shrink-0 items-center justify-center rounded-(--d-radius) bg-(--d-accent) text-base text-(--d-on-accent)">
        {name.charAt(0).toUpperCase()}
      </span>
      <span className="truncate">{name}</span>
    </span>
  );

  return (
    <div className="@container h-full" style={look}>
      <div className={`flex h-full flex-col ${side ? "@xl:flex-row" : ""}`}>
        <header
          className={`flex shrink-0 border-b border-(--d-line) bg-(--d-card) ${
            side
              ? "flex-col gap-3 p-3 @xl:w-52 @xl:gap-6 @xl:border-r @xl:border-b-0 @xl:p-4"
              : tabs
                ? "flex-col gap-1 px-3 pt-3"
                : "flex-col gap-2 p-3 @2xl:flex-row @2xl:items-center @2xl:justify-between @2xl:px-6"
          }`}
        >
          {brand}
          {menu}
        </header>
        <div className="min-h-0 flex-1 overflow-y-auto">{children}</div>
      </div>
    </div>
  );
}

const cardClass = "rounded-(--d-radius) border border-(--d-line) bg-(--d-card)";
const TILTS = ["-12deg", "24deg", "8deg", "-28deg"];

function Section({ section, theme, onOpen }: { section: DemoSection; theme: DemoTheme; onOpen: (screen: string) => void }) {
  const [done, setDone] = useState(false);
  const [picked, setPicked] = useState<number | null>(null);
  const { kind, title, text, items, button, goes_to } = section;

  const press = () => (goes_to ? onOpen(goes_to) : setDone(true));
  const action = button && (
    <div className="flex flex-wrap items-center gap-3">
      <button
        type="button"
        onClick={press}
        className="rounded-(--d-radius) px-5 py-2.5 text-sm font-semibold"
        // On a banner the button swaps the banner's own colours.
        style={
          kind === "banner"
            ? { background: theme.onBanner, color: theme.onBanner === "#ffffff" ? "#16191d" : "#ffffff" }
            : { background: theme.accent, color: theme.onAccent }
        }
      >
        {button}
      </button>
      {done && (
        <span role="status" className="text-sm">
          ✓ This will work in the real one
        </span>
      )}
    </div>
  );

  if (kind === "banner") {
    const center = theme.bannerLayout === "center";
    return (
      <section
        className={`flex flex-col gap-3 rounded-(--d-radius) px-5 py-8 @xl:px-10 @xl:py-12 ${center ? "items-center text-center" : "items-start"}`}
        style={{ background: theme.banner, color: theme.onBanner }}
      >
        {title && <h4 className="text-3xl leading-tight font-bold text-balance @xl:text-4xl">{title}</h4>}
        {text && <p className="max-w-lg">{text}</p>}
        {action}
      </section>
    );
  }

  return (
    <section className="flex flex-col gap-3">
      {title && <h4 className="text-xl font-bold">{title}</h4>}
      {text && <p className="text-(--d-quiet)">{text}</p>}

      {kind === "cards" && (
        <ul className="grid gap-3 @md:grid-cols-2 @3xl:grid-cols-3">
          {items.map((item, i) => (
            <li key={i} className={`flex flex-col overflow-hidden ${cardClass}`}>
              {/* Stands in for a photo. */}
              <div aria-hidden className="relative h-24 overflow-hidden bg-(--d-tint)">
                <span
                  className="absolute top-5 -right-3 h-28 w-28 rounded-(--d-radius) bg-(--d-accent) opacity-25"
                  style={{ rotate: TILTS[i % TILTS.length] }}
                />
                <span className="absolute bottom-1 left-4 text-5xl font-bold text-(--d-accent) opacity-60">{item.title.charAt(0)}</span>
              </div>
              <div className="flex flex-1 flex-col gap-1 p-4">
                <div className="flex flex-wrap items-start justify-between gap-x-2 gap-y-1">
                  <span className="font-semibold">{item.title}</span>
                  {item.tag && <Tag>{item.tag}</Tag>}
                </div>
                {item.detail && <span className="text-sm text-(--d-quiet)">{item.detail}</span>}
              </div>
            </li>
          ))}
        </ul>
      )}

      {kind === "list" && (
        <ul className={cardClass}>
          {items.map((item, i) => (
            <li key={i} className="flex items-center justify-between gap-3 border-b border-(--d-line) px-4 py-3 last:border-b-0">
              <span className="flex min-w-0 flex-col">
                <span className="font-semibold">{item.title}</span>
                {item.detail && <span className="text-sm text-(--d-quiet)">{item.detail}</span>}
              </span>
              {item.tag && <Tag>{item.tag}</Tag>}
            </li>
          ))}
        </ul>
      )}

      {kind === "numbers" && (
        <dl className="grid grid-cols-2 gap-3 @2xl:grid-cols-4">
          {items.map((item, i) => (
            <div key={i} className={`flex flex-col-reverse justify-end p-4 ${cardClass}`}>
              <dt className="text-sm text-(--d-quiet)">{item.title}</dt>
              <dd className="text-2xl font-bold break-words">{item.detail || item.tag}</dd>
            </div>
          ))}
        </dl>
      )}

      {kind === "choices" && (
        <div className="flex flex-wrap gap-2">
          {items.map((item, i) => (
            <button
              key={i}
              type="button"
              aria-pressed={picked === i}
              onClick={() => setPicked(i)}
              className="rounded-(--d-radius) border px-4 py-2 text-sm font-medium"
              style={
                picked === i
                  ? { background: theme.accent, color: theme.onAccent, borderColor: theme.accent }
                  : { background: theme.card, borderColor: theme.line }
              }
            >
              {item.title}
            </button>
          ))}
        </div>
      )}

      {kind === "form" && (
        <div className={`grid gap-4 p-4 @xl:grid-cols-2 @xl:p-5 ${cardClass}`}>
          {items.map((item, i) => (
            <label key={i} className="flex flex-col gap-1 text-sm font-medium">
              {item.title}
              {/* Never sent anywhere: it's only here so the demo feels real. */}
              <input
                type="text"
                autoComplete="off"
                placeholder={item.detail}
                className="rounded-(--d-radius) border border-(--d-line) px-3 py-2 text-base font-normal placeholder:text-(--d-quiet)"
                style={{ background: theme.page }}
              />
            </label>
          ))}
        </div>
      )}
      {action}
    </section>
  );
}

function Tag({ children }: { children: React.ReactNode }) {
  return (
    <span className="shrink-0 rounded-(--d-radius) bg-(--d-tint) px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap">{children}</span>
  );
}
