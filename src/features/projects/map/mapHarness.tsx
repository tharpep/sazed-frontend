import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, vi } from "vitest";

import { TooltipProvider } from "@/components/ui/tooltip";
import { HistorySync } from "@/nav/history";
import { useNavStore } from "@/store/navStore";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

export const PHONE = 390;
export const WIDTHS = [PHONE, 1180, 1280, 1440];
const DEFAULT_WIDTH = 1280;

export let host: HTMLDivElement;
let root: Root;
let width = DEFAULT_WIDTH;
const realMatchMedia = window.matchMedia;
const realHistory = Object.getOwnPropertyDescriptor(window, "history");

export function useWidth(next: number) {
  beforeEach(() => {
    width = next;
  });
}

function matches(query: string): boolean {
  const phone = width < 640;
  const height = phone ? 844 : 900;
  const holds = (feature: string, value: string) => {
    const px = parseFloat(value);
    if (feature === "min-width") return width >= px;
    if (feature === "max-width") return width <= px;
    if (feature === "min-height") return height >= px;
    if (feature === "max-height") return height <= px;
    if (feature === "orientation") return value === (width > height ? "landscape" : "portrait");
    if (feature === "pointer") return value === (phone ? "coarse" : "fine");
    return false;
  };
  return query.split(",").some((alternative) => {
    const conditions = [...alternative.matchAll(/\(\s*([a-z-]+)\s*:\s*([^)]+?)\s*\)/g)];
    return conditions.length > 0 && conditions.every(([, feature, value]) => holds(feature, value));
  });
}

export function installHistory() {
  const entries: unknown[] = [null];
  let at = 0;
  const go = (delta = 0) => {
    setTimeout(() => {
      const next = at + delta;
      if (delta === 0 || next < 0 || next >= entries.length) return;
      at = next;
      const event = new Event("popstate");
      Object.defineProperty(event, "state", { value: structuredClone(entries[at]) });
      window.dispatchEvent(event);
    }, 0);
  };
  Object.defineProperty(window, "history", {
    configurable: true,
    value: {
      get state() {
        return entries[at];
      },
      get length() {
        return entries.length;
      },
      scrollRestoration: "auto",
      pushState(state: unknown) {
        entries.splice(at + 1, entries.length, structuredClone(state));
        at += 1;
      },
      replaceState(state: unknown) {
        entries[at] = structuredClone(state);
      },
      go,
      back: () => go(-1),
      forward: () => go(1),
    },
  });
}

function newRoot() {
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
}

export function installHarness() {
  beforeEach(() => {
    vi.useFakeTimers();
    installHistory();
    Object.defineProperty(window, "matchMedia", {
      configurable: true,
      writable: true,
      value: (query: string) =>
        ({
          matches: matches(query),
          media: query,
          addEventListener: () => undefined,
          removeEventListener: () => undefined,
        }) as unknown as MediaQueryList,
    });
    localStorage.clear();
    sessionStorage.clear();
    const fresh = useNavStore.getInitialState();
    useNavStore.setState({ ...fresh, hub: "work", view: { ...fresh.view, work: "projects" }, open: {}, read: {}, sheet: {} }, true);
    newRoot();
  });

  afterEach(() => {
    act(() => root.unmount());
    document.body.replaceChildren();
    Object.defineProperty(window, "matchMedia", { configurable: true, writable: true, value: realMatchMedia });
    if (realHistory) Object.defineProperty(window, "history", realHistory);
    else delete (window as { history?: History }).history;
    vi.restoreAllMocks();
    vi.useRealTimers();
    Reflect.deleteProperty(document, "hidden");
    Reflect.deleteProperty(document, "visibilityState");
    width = DEFAULT_WIDTH;
  });
}

export async function tab(state: "hidden" | "visible") {
  Object.defineProperty(document, "hidden", { configurable: true, get: () => state === "hidden" });
  Object.defineProperty(document, "visibilityState", { configurable: true, get: () => state });
  await act(async () => {
    document.dispatchEvent(new Event("visibilitychange"));
    if (state === "visible") window.dispatchEvent(new Event("focus"));
  });
  await advance(0);
}

export function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((done) => {
    resolve = done;
  });
  return { promise, resolve };
}

export const dotted = (el: Element) => /since your last visit/i.test(el.textContent ?? "");
export const ringed = (within: Element = document.body) => within.querySelectorAll("i.ring-1").length;

export async function advance(ms: number) {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(ms);
  });
}

export async function render(page: React.ReactNode) {
  await act(async () => {
    root.render(
      <TooltipProvider>
        <div>
          <main>{page}</main>
        </div>
        <HistorySync />
      </TooltipProvider>,
    );
    await vi.advanceTimersByTimeAsync(0);
  });
}

export function reload() {
  act(() => root.unmount());
  document.body.replaceChildren();
  useNavStore.setState(useNavStore.getInitialState(), true);
  newRoot();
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

export async function phoneBack() {
  await act(async () => window.history.back());
  await advance(500);
}

export async function poll() {
  await advance(60_000);
  await act(async () => {
    document.dispatchEvent(new Event("visibilitychange"));
    window.dispatchEvent(new Event("focus"));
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

function titleElement(within: HTMLElement): HTMLElement | null {
  const id = within.getAttribute("aria-labelledby");
  return (id ? document.getElementById(id) : null) ?? within.querySelector<HTMLElement>('h1, h2, [role="heading"]');
}

const closing = (el: Element) => el.hasAttribute("data-closed") || el.hasAttribute("data-ending-style");
const dialogs = () => all(document.body, '[role="dialog"]').filter((d) => !closing(d));
const isCardSheet = (dialog: HTMLElement) => clean(titleElement(dialog)).startsWith("Sheet for ");

export const panel = () => dialogs().find((d) => !isCardSheet(d)) ?? null;
export const cardSheet = () => dialogs().find(isCardSheet) ?? null;
export const cardSheetTitle = () => clean(titleElement(cardSheet()!));

const follows = (a: Node, b: Node) => !!(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING);

const layer = (el: Element) => Number([...el.classList].map((c) => /^z-(\d+)$/.exec(c)?.[1]).find(Boolean) ?? 0);

export function coveredBy(target: HTMLElement): string[] {
  const hidden = target.closest('[aria-hidden="true"], [inert], [data-base-ui-inert]');
  const above = [...document.body.querySelectorAll<HTMLElement>(".fixed")]
    .filter((el) => shown(el) && !closing(el) && !el.contains(target) && !target.contains(el))
    .filter((el) => el.getAttribute("role") === "dialog" || el.classList.contains("inset-0"))
    .filter((el) => !target.classList.contains("fixed") || layer(el) > layer(target) || (layer(el) === layer(target) && follows(target, el)))
    .map((el) => (el.getAttribute("role") === "dialog" ? `the panel "${clean(titleElement(el))}"` : `a scrim at layer ${layer(el)}`));
  return hidden ? ["hidden from the reader", ...above] : above;
}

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

export const dashed = (el: Element) => el.classList.contains("border-dashed");

export const marked = () => all(document.body, '[aria-pressed="true"], [aria-current="true"]').filter((el) => !el.closest('[role="dialog"]'));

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
