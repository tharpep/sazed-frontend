import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, vi } from "vitest";

import { TooltipProvider } from "@/components/ui/tooltip";
import { PHONE_QUERY } from "@/hooks/useIsMobile";
import { useNavStore } from "@/store/navStore";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

export type Viewport = "phone" | "desktop";
export const VIEWPORTS: Viewport[] = ["phone", "desktop"];

export let host: HTMLDivElement;
let root: Root;
let viewport: Viewport = "desktop";
const realMatchMedia = window.matchMedia;

export function useViewport(next: Viewport) {
  beforeEach(() => {
    viewport = next;
  });
}

export function installHarness() {
  beforeEach(() => {
    vi.useFakeTimers();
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
    const nav = useNavStore.getState();
    useNavStore.setState({ hub: "work", view: { ...nav.view, work: "projects" }, open: {}, read: {}, sheet: {} });
    host = document.createElement("div");
    document.body.append(host);
    root = createRoot(host);
  });

  afterEach(() => {
    act(() => root.unmount());
    document.body.replaceChildren();
    Object.defineProperty(window, "matchMedia", { configurable: true, writable: true, value: realMatchMedia });
    vi.restoreAllMocks();
    vi.useRealTimers();
    viewport = "desktop";
  });
}

export async function advance(ms: number) {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(ms);
  });
}

export async function render(page: React.ReactNode) {
  await act(async () => {
    root.render(<TooltipProvider>{page}</TooltipProvider>);
    await vi.advanceTimersByTimeAsync(0);
  });
}

export async function press(el: Element) {
  await act(async () => {
    (el as HTMLElement).focus();
    (el as HTMLElement).click();
  });
  await advance(500);
}

export async function escape() {
  await act(async () => {
    (document.activeElement ?? document.body).dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
  });
  await advance(500);
}

function shown(el: Element): boolean {
  if (el.closest("[hidden]")) return false;
  for (let up = el.parentElement; up; up = up.parentElement) {
    if (up.tagName === "DETAILS" && !(up as HTMLDetailsElement).open && el.closest("summary")?.parentElement !== up) return false;
  }
  return true;
}

const all = (within: ParentNode, selector: string) => [...within.querySelectorAll<HTMLElement>(selector)].filter(shown);

export const clean = (el: Element | null | undefined) => (el?.textContent ?? "").replace(/\s+/g, " ").trim();
export const nameOf = (el: Element) => el.getAttribute("aria-label") ?? clean(el);
export const pageText = () => clean(document.body);
export const texts = () => all(document.body, "body *").filter((el) => !el.children.length).map((el) => clean(el));

const BUTTONS = 'button, [role="button"], summary';
export const buttons = (within: ParentNode = document.body) => all(within, BUTTONS);

function single(found: HTMLElement[], what: string): HTMLElement {
  if (found.length !== 1) throw new Error(`expected one ${what}, found ${found.length}`);
  return found[0];
}

export const button = (name: string | RegExp) =>
  single(
    buttons().filter((b) => (typeof name === "string" ? nameOf(b) === name : name.test(nameOf(b)))),
    `button named ${String(name)}`,
  );

export const panel = () => all(document.body, '[role="dialog"]')[0] ?? null;

export function openPanel(): HTMLElement {
  const found = panel();
  if (!found) throw new Error("no panel is open");
  return found;
}

export const road = () => document.querySelector<HTMLElement>('[aria-label="The road"]');

export const roadButtons = () => (road() ? buttons(road()!) : []);

export const roadStep = (title: string) =>
  single(
    roadButtons().filter((b) => clean(b).includes(title)),
    `road button holding ${title}`,
  );

const offRoad = () => buttons().filter((b) => !b.closest('[role="dialog"]') && !road()?.contains(b));

export const box = (what: string) =>
  single(
    offRoad().filter((b) => clean(b).includes(what)),
    `box saying ${what}`,
  );

export const hasBox = (what: string) => offRoad().some((b) => clean(b).includes(what));

export const marked = () => all(document.body, '[aria-pressed="true"], [aria-current="true"]').filter((el) => !el.closest('[role="dialog"]'));

function titleElement(within: HTMLElement): HTMLElement | null {
  const id = within.getAttribute("aria-labelledby");
  return (id ? document.getElementById(id) : null) ?? within.querySelector<HTMLElement>('h1, h2, [role="heading"]');
}

export const panelTitle = () => clean(titleElement(openPanel()));

const MARKERS = 'h1, h2, h3, h4, h5, h6, [role="heading"], summary, button[aria-expanded]';

function markers(): HTMLElement[] {
  const within = openPanel();
  const title = titleElement(within);
  const found = all(within, MARKERS).filter((el) => el !== title && !el.querySelector("img"));
  return found.filter((el) => !found.some((other) => other !== el && el.contains(other)));
}

export const sectionNames = () => markers().map((m) => clean(m));

export function section(name: RegExp): HTMLElement {
  return single(
    markers().filter((m) => name.test(clean(m))),
    `section ${String(name)} in [${sectionNames().join(" | ")}]`,
  );
}

const follows = (a: Node, b: Node) => !!(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING);

export const inOrder = (...els: Node[]) => els.every((el, i) => i === 0 || follows(els[i - 1], el));

function under(name: RegExp, selector: string): HTMLElement[] {
  const list = markers();
  const start = section(name);
  const end = list[list.indexOf(start) + 1];
  return all(openPanel(), selector).filter(
    (el) => !list.includes(el) && !start.contains(el) && follows(start, el) && (!end || (follows(el, end) && !el.contains(end))),
  );
}

export const rows = (name: RegExp) => under(name, BUTTONS);
export const lines = (name: RegExp) => under(name, "li").map((li) => clean(li));

export function row(title: string): HTMLElement {
  return single(
    buttons(openPanel()).filter((b) => clean(b).includes(title)),
    `panel row holding ${title}`,
  );
}

export const hasRow = (title: string) => buttons(openPanel()).some((b) => clean(b).includes(title));

export const backButton = () => buttons(openPanel()).find((b) => /back/i.test(nameOf(b))) ?? null;
export const closeButton = () => single(buttons(openPanel()).filter((b) => /^close/i.test(nameOf(b))).slice(-1), "close button");

export const glyphs = (within: Element) => [...within.querySelectorAll('[role="img"]')].map((el) => el.getAttribute("aria-label"));

export function expectTitles(found: HTMLElement[], titles: string[]) {
  expect(found).toHaveLength(titles.length);
  titles.forEach((title, i) => expect(clean(found[i])).toContain(title));
}

export const sheet = () => useNavStore.getState().sheet["work:projects"];
