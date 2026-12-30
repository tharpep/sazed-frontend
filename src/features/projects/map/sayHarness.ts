import { act } from "react";
import { vi } from "vitest";

import { ApiError, apiFetch } from "@/api/client";

import { advance, buttons, clean, nameOf, openPanel, press } from "./mapHarness";

export interface On {
  kind: "part" | "step" | "past" | "project";
  id: string;
  name: string;
}

export interface Said {
  id: string;
  project: string;
  on: On;
  text: string;
  reader: "sazed" | "claude";
  state: "sent" | "reading" | "working" | "asks" | "done" | "failed" | "kept";
  answer: string | null;
  choices: string[] | null;
  picked: string | null;
  changes: Record<string, unknown>[];
  press: string | null;
  by: string | null;
  undone: boolean;
  closed: boolean;
  at: string;
  updated_at: string;
}

export const ON = {
  project: { kind: "project", id: "trail-map", name: "Trail map" },
  places: { kind: "part", id: "place", name: "Places" },
  signs: { kind: "part", id: "signs", name: "Signs" },
  ferry: { kind: "part", id: "ferry", name: "Ferry" },
  gate: { kind: "step", id: "gate", name: "Open the gate" },
  parking: { kind: "past", id: "ws-3", name: "Somewhere to park" },
  sketches: { kind: "past", id: "ws-0", name: "Paper sketches" },
} satisfies Record<string, On>;

export function said(id: string, on: On, over: Partial<Said> = {}, minutes = 12): Said {
  const at = new Date(Date.now() - minutes * 60_000).toISOString();
  return {
    id,
    project: "trail-map",
    on,
    text: `Words of ${id}.`,
    reader: "sazed",
    state: "done",
    answer: null,
    choices: null,
    picked: null,
    changes: [],
    press: null,
    by: null,
    undone: false,
    closed: false,
    at,
    updated_at: at,
    ...over,
  };
}

export type Route = "list" | "post" | "patch" | "undo" | "answer";

export interface Call {
  route: Route;
  id: string;
  body: Record<string, unknown>;
}

export const refused = (reason: string) => new ApiError(JSON.stringify({ detail: reason }), 409);
export const missing = () => new ApiError('{"detail":"Not Found"}', 404);
export const down = () => new ApiError("offline", 500);
export const hang = () => new Promise<never>(() => undefined);

function routeOf(method: string, path: string): { route: Route; id: string } | null {
  const bare = path.split("?")[0].replace(/^\/|\/$/g, "");
  if (/^board\/projects\/[^/]+\/comments$/.test(bare)) return { route: method === "POST" ? "post" : "list", id: "" };
  const one = bare.match(/^board\/comments\/([^/]+)(?:\/(undo|answer))?$/);
  return one ? { route: (one[2] as Route | undefined) ?? "patch", id: decodeURIComponent(one[1]) } : null;
}

const cut = (signal: AbortSignal) =>
  new Promise<never>((_, reject) => signal.addEventListener("abort", () => reject(new DOMException("aborted", "AbortError"))));

export function sazed(...start: Said[]) {
  let made = 0;
  const server = {
    comments: structuredClone(start),
    calls: [] as Call[],
    opened: [] as string[],
    on: {} as Partial<Record<Route, (call: Call) => unknown>>,
    look: null as ((opened?: string) => unknown) | null,
    count: (route: Route) => server.calls.filter((c) => c.route === route).length,
    bodies: (route: Route) => server.calls.filter((c) => c.route === route).map((c) => c.body),
    set(id: string, over: Partial<Said>) {
      Object.assign(find(id), over);
    },
    view: (id: string) => structuredClone(find(id)),
    handle,
  };

  function find(id: string): Said {
    const found = server.comments.find((c) => c.id === id);
    if (!found) throw missing();
    return found;
  }

  function handle({ route, id, body }: Call): unknown {
    if (route === "list") return { comments: structuredClone(server.comments) };
    if (route === "post") {
      const { id: own, on, text, reader } = body as unknown as Pick<Said, "on" | "text" | "reader"> & { id?: string };
      const stored = server.comments.find((c) => c.id === own);
      if (stored) return structuredClone(stored);
      const next = said(own ?? `new-${++made}`, on, { text, reader, state: reader === "claude" ? "kept" : "sent" }, 0);
      server.comments.unshift(next);
      return structuredClone(next);
    }
    const comment = find(id);
    if (route === "undo") comment.undone = true;
    if (route === "patch") {
      const { closed, picked, reader } = body as { closed?: boolean; picked?: string; reader?: Said["reader"] };
      if (closed !== undefined) comment.closed = closed;
      if (picked !== undefined) Object.assign(comment, { picked, choices: null, state: comment.reader === "claude" ? "kept" : "sent" });
      if (reader !== undefined) Object.assign(comment, { reader, answer: null, by: null, state: reader === "claude" ? "kept" : "sent" });
    }
    return structuredClone(comment);
  }

  vi.mocked(apiFetch).mockImplementation(async (path, init) => {
    const method = init?.method ?? "GET";
    const body = (init?.body ? JSON.parse(String(init.body)) : {}) as Record<string, unknown>;
    if (path.endsWith("/look")) {
      if (typeof body.opened === "string") server.opened.push(body.opened);
      return server.look ? server.look(body.opened as string | undefined) : hang();
    }
    const found = routeOf(method, path);
    if (!found) return hang();
    const call = { ...found, body };
    server.calls.push(call);
    const own = server.on[call.route];
    const answer = own ? own(call) : handle(call);
    return init?.signal ? Promise.race([answer, cut(init.signal)]) : answer;
  });

  return server;
}

export const writes = () =>
  vi
    .mocked(apiFetch)
    .mock.calls.filter(([path, init]) => (init?.method ?? "GET") !== "GET" && !path.endsWith("/look"))
    .map(([path, init]) => `${init!.method} ${path.replace(/^\//, "")}`);

export const commentsButtons = () => buttons().filter((b) => /^Comments\b/.test(nameOf(b)));

export function commentsButton(): HTMLElement {
  const [first] = commentsButtons();
  if (!first) throw new Error("there is no Comments button in the header");
  return first;
}

export const openComments = () => press(commentsButton());

export const hasField = () => !!openPanel().querySelector("textarea");

export function field(): HTMLTextAreaElement {
  const found = [...openPanel().querySelectorAll("textarea")];
  if (found.length !== 1) throw new Error(`expected one field in the panel, found ${found.length}`);
  return found[0];
}

export const fieldName = () => field().getAttribute("aria-label");

export async function typeIn(words: string) {
  const into = field();
  await act(async () => {
    into.focus();
    Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value")!.set!.call(into, words);
    into.dispatchEvent(new Event("input", { bubbles: true }));
  });
}

export async function enter() {
  const into = field();
  await act(async () => {
    into.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true }));
    await vi.advanceTimersByTimeAsync(0);
  });
}

export async function click(el: HTMLElement) {
  await act(async () => {
    el.click();
    await vi.advanceTimersByTimeAsync(0);
  });
}

export async function pass(ms: number) {
  for (let left = ms; left > 0; left -= 500) await advance(Math.min(500, left));
}

export async function tap(el: Element) {
  await press(el);
  await advance(100);
}

function holding(words: string): HTMLElement[] {
  const found = [...openPanel().querySelectorAll<HTMLElement>("li")].filter((li) => clean(li).includes(words));
  return found.filter((li) => !found.some((other) => other !== li && other.contains(li)));
}

export const hasNote = (words: string) => holding(words).length > 0;

export function note(words: string): HTMLElement {
  const found = holding(words);
  if (found.length !== 1) throw new Error(`expected one comment holding "${words}", found ${found.length}`);
  return found[0];
}

export const offers = (words: string) => buttons(note(words)).map(nameOf).sort();

export function action(words: string, name: string | RegExp): HTMLElement {
  const found = buttons(note(words)).filter((b) => (typeof name === "string" ? nameOf(b) === name : name.test(nameOf(b))));
  if (found.length !== 1) throw new Error(`expected one ${String(name)} under "${words}", found ${found.length} in [${offers(words).join(" | ")}]`);
  return found[0];
}

export const leaf = (within: Element, words: string) =>
  [...within.querySelectorAll<HTMLElement>("*")].find(
    (el) => clean(el).includes(words) && ![...el.children].some((child) => clean(child).includes(words)),
  ) ?? null;

export const commented = (el: Element) => /has comments|waits? for your answer|asks you/i.test(el.textContent ?? "");
export const amber = (el: Element) => [...el.querySelectorAll("svg")].some((svg) => /(^| )fill-warn( |$)/.test(svg.getAttribute("class") ?? ""));
