/**
 * The looks a client's demo can have (AI8). The API picks one at random for
 * each project; these names must match THEMES in backend/projects/demo.py.
 *
 * A theme is more than colours: the font, the corners, where the menu sits
 * and how the banner is laid out change too. Text pairs meet WCAG AA. A demo
 * always shows its own colours, whatever the visitor's light or dark mode.
 */
export type DemoTheme = {
  label: string;
  /** Page, cards, text, quieter text and lines. */
  page: string;
  card: string;
  ink: string;
  quiet: string;
  line: string;
  /** Buttons and highlights, and the text on them. */
  accent: string;
  onAccent: string;
  /** A pale version of the accent, behind labels and pictures. */
  tint: string;
  /** The banner's background, and the text on it. */
  banner: string;
  onBanner: string;
  font: string;
  radius: string;
  /** Where the menu sits on a wide screen. */
  menu: "top" | "side" | "tabs";
  bannerLayout: "left" | "center";
};

const SANS = 'ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
const SERIF = 'ui-serif, "Iowan Old Style", Georgia, "Times New Roman", serif';
const ROUNDED = 'ui-rounded, "SF Pro Rounded", "Avenir Next", Nunito, "Trebuchet MS", sans-serif';
const HUMANIST = 'Optima, Candara, "Gill Sans", "Noto Sans", sans-serif';

export const THEMES: Record<string, DemoTheme> = {
  ocean: {
    label: "Ocean",
    page: "#f3f8fc", card: "#ffffff", ink: "#0c2233", quiet: "#4a6172", line: "#d5e3ee",
    accent: "#0b5f95", onAccent: "#ffffff", tint: "#dceefa",
    banner: "linear-gradient(120deg, #063a5e, #0b6a9f)", onBanner: "#ffffff",
    font: SANS, radius: "14px", menu: "top", bannerLayout: "left",
  },
  forest: {
    label: "Forest",
    page: "#f6f7f1", card: "#ffffff", ink: "#1b2a1f", quiet: "#55635a", line: "#dde3d6",
    accent: "#2c6240", onAccent: "#ffffff", tint: "#e2eedd",
    banner: "#e2eedd", onBanner: "#1b3a26",
    font: SERIF, radius: "4px", menu: "top", bannerLayout: "center",
  },
  berry: {
    label: "Berry",
    page: "#fff6f9", card: "#ffffff", ink: "#331222", quiet: "#75505f", line: "#f3d9e3",
    accent: "#b0184f", onAccent: "#ffffff", tint: "#fde3ec",
    banner: "linear-gradient(135deg, #8d0f3f, #c22a63)", onBanner: "#ffffff",
    font: ROUNDED, radius: "24px", menu: "tabs", bannerLayout: "center",
  },
  midnight: {
    label: "Midnight",
    page: "#0e1220", card: "#181e30", ink: "#eef1fa", quiet: "#a9b2c9", line: "#2b3450",
    accent: "#8fb4ff", onAccent: "#0b1530", tint: "#232d4b",
    banner: "linear-gradient(135deg, #1a2547, #2c3f7c)", onBanner: "#ffffff",
    font: SANS, radius: "10px", menu: "side", bannerLayout: "left",
  },
  sunshine: {
    label: "Sunshine",
    page: "#fffbee", card: "#ffffff", ink: "#2d2408", quiet: "#6a5d33", line: "#f0e4bb",
    accent: "#2d2408", onAccent: "#ffe27a", tint: "#fff0b8",
    banner: "#ffd84d", onBanner: "#2d2408",
    font: ROUNDED, radius: "18px", menu: "top", bannerLayout: "left",
  },
  slate: {
    label: "Slate",
    page: "#f4f5f6", card: "#ffffff", ink: "#16191d", quiet: "#565d66", line: "#dcdfe3",
    accent: "#16191d", onAccent: "#ffffff", tint: "#e7e9ec",
    banner: "#ffffff", onBanner: "#16191d",
    font: SANS, radius: "0px", menu: "side", bannerLayout: "left",
  },
  terracotta: {
    label: "Terracotta",
    page: "#fbf5ef", card: "#fffdfa", ink: "#35201a", quiet: "#73594f", line: "#eadaca",
    accent: "#a1431f", onAccent: "#ffffff", tint: "#f6e2d3",
    banner: "linear-gradient(160deg, #7f3217, #ad4c25)", onBanner: "#ffffff",
    font: HUMANIST, radius: "8px", menu: "tabs", bannerLayout: "left",
  },
  lavender: {
    label: "Lavender",
    page: "#f8f6fd", card: "#ffffff", ink: "#241a3d", quiet: "#5f5479", line: "#e2dbf3",
    accent: "#5b3fa6", onAccent: "#ffffff", tint: "#ebe4fb",
    banner: "#ebe4fb", onBanner: "#332063",
    font: SERIF, radius: "20px", menu: "side", bannerLayout: "center",
  },
};

export const DEFAULT_THEME = THEMES.ocean;

/** Another look at random, never the one showing now. */
export function anotherTheme(current: string): string {
  const others = Object.keys(THEMES).filter((name) => name !== current);
  return others[Math.floor(Math.random() * others.length)];
}
