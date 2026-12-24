import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

const GLOBALS = readFileSync(path.resolve(__dirname, "globals.css"), "utf8");
const CARD = readFileSync(path.resolve(__dirname, "../cards/card.css"), "utf8");
const AA_BODY_TEXT = 4.5;

type Rgb = [number, number, number];
type Theme = "light" | "dark";

function token(name: string, theme: Theme): string {
  const found = GLOBALS.match(new RegExp(`--color-${name}-${theme}:\\s*(oklch\\([^)]*\\))`));
  if (!found) throw new Error(`--color-${name}-${theme} is missing from globals.css`);
  return found[1];
}

function linearRgb(oklch: string): Rgb {
  const [L, C, H] = oklch.slice(6, -1).trim().split(/\s+/).map(Number);
  const a = C * Math.cos((H * Math.PI) / 180);
  const b = C * Math.sin((H * Math.PI) / 180);
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  const channels: Rgb = [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ];
  return channels.map((v) => Math.min(1, Math.max(0, v))) as Rgb;
}

const encode = (v: number) => (v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055);
const decode = (v: number) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);

function tinted(top: Rgb, under: Rgb, alpha: number): Rgb {
  return top.map((v, i) => decode(alpha * encode(v) + (1 - alpha) * encode(under[i]))) as Rgb;
}

function contrast(one: Rgb, two: Rgb): number {
  const luminance = ([r, g, b]: Rgb) => 0.2126 * r + 0.7152 * g + 0.0722 * b;
  const [low, high] = [luminance(one), luminance(two)].sort((x, y) => x - y);
  return (high + 0.05) / (low + 0.05);
}

describe.each<Theme>(["light", "dark"])("status text in %s", (theme) => {
  const grounds = ["bg", "surface", "raised"].map((name) => linearRgb(token(name, theme)));

  it.each(["ok", "warn", "err", "primary", "muted-foreground"])("%s reads on every background", (name) => {
    const text = linearRgb(token(name, theme));
    for (const ground of grounds) expect(contrast(text, ground)).toBeGreaterThanOrEqual(AA_BODY_TEXT);
  });

  it.each(["ok", "warn", "err"])("%s reads on its own 10%% tint", (name) => {
    const text = linearRgb(token(name, theme));
    for (const ground of grounds) {
      expect(contrast(text, tinted(text, ground, 0.1))).toBeGreaterThanOrEqual(AA_BODY_TEXT);
    }
  });
});

describe("destructive controls", () => {
  const ui = path.resolve(__dirname, "../components/ui");
  const tints = readdirSync(ui).flatMap((file) =>
    [...readFileSync(path.join(ui, file), "utf8").matchAll(/bg-destructive\/(\d+)/g)].map((m) => Number(m[1]) / 100),
  );

  it.each<Theme>(["light", "dark"])("read on their strongest tint in %s, on the page, a card and a dialog's footer", (theme) => {
    const text = linearRgb(token("err", theme));
    const [bg, surface, raised] = ["bg", "surface", "raised"].map((name) => linearRgb(token(name, theme)));
    expect(tints.length).toBeGreaterThan(0);
    for (const ground of [bg, surface, tinted(raised, surface, 0.5)]) {
      expect(contrast(text, tinted(text, ground, Math.max(...tints)))).toBeGreaterThanOrEqual(AA_BODY_TEXT);
    }
  });
});

describe("card colours", () => {
  it.each(["ok", "warn", "err"])("%s matches the console's token", (name) => {
    const rule = CARD.match(new RegExp(`--color-${name}:[^;]*;`))?.[0] ?? "";
    expect(rule).toContain(`light-dark(${token(name, "light")}, ${token(name, "dark")})`);
  });
});
