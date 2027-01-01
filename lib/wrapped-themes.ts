import {
  WRAPPED_CARD_IDS,
  type WrappedCardId,
  type WrappedThemeId,
  type WrappedTransitionKind,
} from "./wrapped-types.ts";

export type WrappedThemeTokens = {
  id: WrappedThemeId;
  label: string;
  bg: string;
  surface: string;
  ink: string;
  secondary: string;
  muted: string;
  line: string;
  border: string;
  accent: string;
  accentSoft: string;
};

export const DEFAULT_WRAPPED_THEME: WrappedThemeId = "paper";

export const WRAPPED_THEMES: Record<WrappedThemeId, WrappedThemeTokens> = {
  paper: {
    id: "paper",
    label: "Paper Monograph",
    bg: "#f5f5f2",
    surface: "#ffffff",
    ink: "#141412",
    secondary: "#4a4a45",
    muted: "#6e6e68",
    line: "rgba(20, 20, 18, 0.12)",
    border: "rgba(20, 20, 18, 0.14)",
    accent: "#2f6f4e",
    accentSoft: "rgba(47, 111, 78, 0.16)",
  },
  carbon: {
    id: "carbon",
    label: "Carbon Print",
    bg: "#111110",
    surface: "#1a1a18",
    ink: "#f4f4f0",
    secondary: "#b8b8b0",
    muted: "#85857d",
    line: "rgba(244, 244, 240, 0.12)",
    border: "rgba(244, 244, 240, 0.14)",
    accent: "#6ee7b7",
    accentSoft: "rgba(110, 231, 183, 0.16)",
  },
  botanical: {
    id: "botanical",
    label: "Botanical Press",
    bg: "#112117",
    surface: "#182c20",
    ink: "#f2efe9",
    secondary: "#c9d6cd",
    muted: "#93a89a",
    line: "rgba(242, 239, 233, 0.14)",
    border: "rgba(242, 239, 233, 0.16)",
    accent: "#e2b659",
    accentSoft: "rgba(226, 182, 89, 0.18)",
  },
  swiss: {
    id: "swiss",
    label: "Swiss Vermilion",
    bg: "#fafafa",
    surface: "#ffffff",
    ink: "#0b0b0c",
    secondary: "#3f424a",
    muted: "#60646e",
    line: "rgba(11, 11, 12, 0.12)",
    border: "rgba(11, 11, 12, 0.14)",
    accent: "#c81e1e",
    accentSoft: "rgba(200, 30, 30, 0.14)",
  },
  cyanotype: {
    id: "cyanotype",
    label: "Midnight Cyanotype",
    bg: "#0b1628",
    surface: "#122038",
    ink: "#eef3fb",
    secondary: "#bccbe0",
    muted: "#8ea5c4",
    line: "rgba(238, 243, 251, 0.14)",
    border: "rgba(238, 243, 251, 0.16)",
    accent: "#7dd3fc",
    accentSoft: "rgba(125, 211, 252, 0.16)",
  },
};

export const WRAPPED_CHAPTER_TITLES: Record<WrappedCardId, string> = {
  cover: "Annual edition",
  code: "Code rhythm",
  cadence: "Monthly cadence",
  repos: "Top repositories",
  stack: "Languages and stack",
  spotlight: "Spotlight build",
  builds: "Shipped builds",
  reach: "Global reach",
  yoy: "Year over year",
  likes: "Crowd favorite",
  persona: "Builder signature",
  summary: "Year colophon",
};

export const WRAPPED_TRANSITION_KIND: Record<WrappedCardId, WrappedTransitionKind> = {
  cover: "slide",
  code: "slide",
  cadence: "curtain",
  repos: "slide",
  stack: "slide",
  spotlight: "curtain",
  builds: "slide",
  reach: "slide",
  yoy: "curtain",
  likes: "depth",
  persona: "depth",
  summary: "depth",
};

export function isWrappedThemeId(value: string): value is WrappedThemeId {
  return value in WRAPPED_THEMES;
}

export function isWrappedCardId(value: string): value is WrappedCardId {
  return (WRAPPED_CARD_IDS as readonly string[]).includes(value);
}
