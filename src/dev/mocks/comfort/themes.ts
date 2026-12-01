import type { CSSProperties } from "react";

interface Tokens {
  shell: string;
  bg: string;
  surface: string;
  raised: string;
  line: string;
  ink: string;
  ink2: string;
  muted: string;
  primary: string;
  onPrimary: string;
  ok: string;
  warn: string;
  err: string;
}

const LIGHT_STATE = {
  primary: "oklch(0.520 0.150 258)",
  onPrimary: "oklch(1 0 0)",
  ok: "oklch(0.560 0.140 155)",
  warn: "oklch(0.620 0.140 70)",
  err: "oklch(0.550 0.190 27)",
};

const DARK_STATE = {
  primary: "oklch(0.720 0.120 255)",
  ok: "oklch(0.740 0.140 155)",
  warn: "oklch(0.800 0.130 80)",
  err: "oklch(0.700 0.170 25)",
};

const CURRENT_DARK_BG = "oklch(0.170 0.005 265)";
const WARM_BG = "oklch(0.185 0.007 70)";

// Contrast, measured from these values (OKLCH to sRGB, WCAG 2 ratio):
// paper ink/bg 15.4, ink-2/bg 7.2, muted/bg 5.1; warm ink/bg 15.9, ink-2/bg 8.7, muted/bg 5.5.
const THEMES = {
  current: {
    label: "Current light",
    short: "Light",
    dark: false,
    tokens: {
      shell: "oklch(0.945 0.004 265)",
      bg: "oklch(0.990 0.001 265)",
      surface: "oklch(1.000 0.000 0)",
      raised: "oklch(0.955 0.004 265)",
      line: "oklch(0.905 0.005 265)",
      ink: "oklch(0.220 0.010 265)",
      ink2: "oklch(0.450 0.012 265)",
      muted: "oklch(0.540 0.012 265)",
      ...LIGHT_STATE,
    },
  },
  "current-dark": {
    label: "Current dark",
    short: "Dark",
    dark: true,
    tokens: {
      shell: "oklch(0.145 0.005 265)",
      bg: CURRENT_DARK_BG,
      surface: "oklch(0.205 0.006 265)",
      raised: "oklch(0.245 0.007 265)",
      line: "oklch(0.290 0.008 265)",
      ink: "oklch(0.950 0.003 265)",
      ink2: "oklch(0.750 0.008 265)",
      muted: "oklch(0.600 0.010 265)",
      onPrimary: CURRENT_DARK_BG,
      ...DARK_STATE,
    },
  },
  paper: {
    label: "Paper",
    short: "Paper",
    dark: false,
    tokens: {
      shell: "oklch(0.935 0.008 85)",
      bg: "oklch(0.972 0.007 85)",
      surface: "oklch(0.988 0.004 85)",
      raised: "oklch(0.950 0.008 85)",
      line: "oklch(0.895 0.010 85)",
      ink: "oklch(0.235 0.012 70)",
      ink2: "oklch(0.440 0.014 70)",
      muted: "oklch(0.520 0.014 70)",
      ...LIGHT_STATE,
    },
  },
  warm: {
    label: "Warm dark",
    short: "Warm",
    dark: true,
    tokens: {
      shell: "oklch(0.150 0.006 70)",
      bg: WARM_BG,
      surface: "oklch(0.225 0.008 70)",
      raised: "oklch(0.265 0.009 70)",
      line: "oklch(0.310 0.010 70)",
      ink: "oklch(0.945 0.006 85)",
      ink2: "oklch(0.760 0.010 80)",
      muted: "oklch(0.640 0.010 75)",
      onPrimary: WARM_BG,
      ...DARK_STATE,
    },
  },
} satisfies Record<string, { label: string; short: string; dark: boolean; tokens: Tokens }>;

export type ThemeId = keyof typeof THEMES;

export const THEME_IDS = Object.keys(THEMES) as ThemeId[];

export function themeId(value: string | null): ThemeId {
  return value && value in THEMES ? (value as ThemeId) : "current";
}

export function themeLabel(id: ThemeId, short = false) {
  return short ? THEMES[id].short : THEMES[id].label;
}

export function isDarkTheme(id: ThemeId) {
  return THEMES[id].dark;
}

// Every token the shell and the shadcn primitives read, set on the mock's wrapper so the theme
// stays inside it whatever <html> carries. Both the DESIGN.md names and shadcn's aliases are
// listed because the aliases resolve on :root, above the wrapper.
export function themeStyle(id: ThemeId): CSSProperties {
  const t: Tokens = THEMES[id].tokens;
  return {
    "--color-bg": t.bg,
    "--color-surface": t.surface,
    "--color-raised": t.raised,
    "--color-line": t.line,
    "--color-ink": t.ink,
    "--color-ink-2": t.ink2,
    "--color-muted": t.muted,
    "--color-primary": t.primary,
    "--color-ok": t.ok,
    "--color-warn": t.warn,
    "--color-accent": t.warn,
    "--color-err": t.err,
    "--background": t.bg,
    "--foreground": t.ink,
    "--card": t.surface,
    "--card-foreground": t.ink,
    "--popover": t.surface,
    "--popover-foreground": t.ink,
    "--primary": t.primary,
    "--primary-foreground": t.onPrimary,
    "--secondary": t.surface,
    "--secondary-foreground": t.ink,
    "--muted": t.surface,
    "--muted-foreground": t.muted,
    "--accent": t.surface,
    "--accent-foreground": t.ink,
    "--destructive": t.err,
    "--border": t.line,
    "--input": t.line,
    "--ring": t.primary,
    "--sidebar": t.shell,
    "--sidebar-foreground": t.ink,
    "--sidebar-border": t.line,
    colorScheme: THEMES[id].dark ? "dark" : "light",
  } as CSSProperties;
}
