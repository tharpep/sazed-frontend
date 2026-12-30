import { act, type ReactNode } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, vi } from "vitest";

import { getLive, type LivePayload } from "@/api/live";
import { TooltipProvider } from "@/components/ui/tooltip";
import { PHONE_QUERY } from "@/hooks/useIsMobile";
import { useNavStore } from "@/store/navStore";

import { LivePanel } from "./LivePanel";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

export type Viewport = "phone" | "desktop";
export const VIEWPORTS: Viewport[] = ["phone", "desktop"];

export let host: HTMLDivElement;
let root: Root;
const realMatchMedia = window.matchMedia;

export function installHarness(viewport: Viewport) {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2030-06-01T00:00:00Z"));
    vi.mocked(getLive).mockReset();
    Object.defineProperty(window, "matchMedia", {
      configurable: true,
      writable: true,
      value: (query: string) =>
        ({
          matches: query === PHONE_QUERY && viewport === "phone",
          media: query,
          addEventListener: () => undefined,
          removeEventListener: () => undefined,
        }) as unknown as MediaQueryList,
    });
    useNavStore.setState({ hub: "home", open: {}, read: {}, sheet: {} });
    host = document.createElement("div");
    document.body.append(host);
    root = createRoot(host);
  });

  afterEach(() => {
    act(() => root.unmount());
    host.remove();
    Object.defineProperty(window, "matchMedia", { configurable: true, writable: true, value: realMatchMedia });
    vi.restoreAllMocks();
    vi.useRealTimers();
  });
}

export function serve(...steps: (LivePayload | Error)[]) {
  let at = 0;
  vi.mocked(getLive).mockImplementation(() => {
    const step = steps[Math.min(at++, steps.length - 1)];
    return step instanceof Error ? Promise.reject(step) : Promise.resolve(structuredClone(step));
  });
}

export async function mount(page: ReactNode = <LivePanel />) {
  await act(async () => {
    root.render(<TooltipProvider>{page}</TooltipProvider>);
    await vi.advanceTimersByTimeAsync(0);
  });
}

export async function advance(ms: number) {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(ms);
  });
}

export function press(el: Element) {
  act(() => void el.dispatchEvent(new MouseEvent("click", { bubbles: true })));
}

export const text = () => host.textContent ?? "";

export function byText(match: string | RegExp): HTMLElement[] {
  const hit = (el: Element) => {
    const t = (el.textContent ?? "").trim();
    return typeof match === "string" ? t === match : match.test(t);
  };
  return [...host.querySelectorAll<HTMLElement>("*")].filter(
    (el) => hit(el) && ![...el.children].some((child) => hit(child)),
  );
}

export function one(match: string | RegExp): HTMLElement {
  const found = byText(match);
  if (found.length !== 1) throw new Error(`expected one element with text ${String(match)}, found ${found.length}`);
  return found[0];
}

const TAPPABLE = 'button, a, [role="button"], [role="link"]';
export const tappable = (el: Element) => el.closest(TAPPABLE);

export function rowOf(title: string, titles: string[]): HTMLElement {
  let row = one(title);
  const others = titles.filter((t) => t !== title);
  while (row.parentElement && row.parentElement !== host) {
    const parent = row.parentElement;
    if (others.some((t) => (parent.textContent ?? "").includes(t))) break;
    row = parent;
  }
  return row;
}

export function inOrder(...els: Element[]): boolean {
  return els.every(
    (el, i) => i === 0 || !!(els[i - 1].compareDocumentPosition(el) & Node.DOCUMENT_POSITION_FOLLOWING),
  );
}

export function commonAncestor(els: Element[]): Element {
  let up: Element | null = els[0];
  while (up && !els.every((el) => up!.contains(el))) up = up.parentElement;
  return up ?? host;
}

export const headings = () =>
  [...host.querySelectorAll('h1, h2, h3, [role="heading"]')].map((h) => (h.textContent ?? "").trim());

export const images = (within: Element) =>
  [...within.querySelectorAll('[role="img"]')].map((el) => el.getAttribute("aria-label"));

export function pill(): HTMLElement {
  const found = host.querySelectorAll<HTMLElement>('[role="status"]');
  if (found.length !== 1) throw new Error(`expected one status pill, found ${found.length}`);
  return found[0];
}
