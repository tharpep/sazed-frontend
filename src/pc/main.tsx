import "./pc.css";
import { createRef } from "react";
import { createRoot } from "react-dom/client";
import { flushSync } from "react-dom";

import { Bar } from "./Bar";
import { ask, type View } from "./bridge";

const dark = window.matchMedia("(prefers-color-scheme: dark)");
const followTheme = () => document.documentElement.classList.toggle("dark", dark.matches);
followTheme();
dark.addEventListener("change", followTheme);

const root = createRoot(document.getElementById("root")!);
const input = createRef<HTMLInputElement>();
let view: View | null = null;
let visit = 0;

const draw = () => {
  if (view) flushSync(() => root.render(<Bar key={visit} view={view!} ask={ask} input={input} />));
};

window.sazed = {
  view(next) {
    view = next;
    draw();
  },
  hidden() {
    visit += 1;
    draw();
  },
  shown() {
    input.current?.focus();
    requestAnimationFrame(() => requestAnimationFrame(() => ask({ do: "drawn" })));
  },
};
ask({ do: "ready" });
