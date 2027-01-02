import "./pc.css";
import { createRef } from "react";
import { createRoot } from "react-dom/client";
import { flushSync } from "react-dom";

import { Bar } from "./Bar";
import { ask, type View } from "./bridge";

const KEEPS_PLACE_MS = 90_000;

const dark = window.matchMedia("(prefers-color-scheme: dark)");
const followTheme = () => document.documentElement.classList.toggle("dark", dark.matches);
followTheme();
dark.addEventListener("change", followTheme);

const root = createRoot(document.getElementById("root")!);
const input = createRef<HTMLInputElement>();
let view: View | null = null;
let visit = 0;
let hiddenAt = 0;
let reset: ReturnType<typeof setTimeout>;

const draw = () => {
  if (view) flushSync(() => root.render(<Bar key={visit} view={view!} ask={ask} input={input} />));
};

const startOver = () => {
  hiddenAt = 0;
  visit += 1;
  draw();
};

window.sazed = {
  view(next) {
    view = next;
    draw();
  },
  hidden() {
    clearTimeout(reset);
    hiddenAt = Date.now();
    reset = setTimeout(startOver, KEEPS_PLACE_MS);
  },
  shown() {
    clearTimeout(reset);
    if (hiddenAt && Date.now() - hiddenAt >= KEEPS_PLACE_MS) startOver();
    input.current?.focus();
    requestAnimationFrame(() => requestAnimationFrame(() => ask({ do: "drawn" })));
  },
};
ask({ do: "ready" });
