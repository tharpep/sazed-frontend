// @vitest-environment happy-dom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { Swap } from "@/api/home";

vi.mock("@/api/client", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/api/client")>()),
  apiFetch: vi.fn(),
  gatewayFetch: vi.fn(),
}));

import { ApiError, apiFetch, gatewayFetch } from "@/api/client";
import { PHONE_QUERY } from "@/hooks/useIsMobile";

import { HomePage } from "./HomePage";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const DAY = "2026-12-10";
const RENT = "Pay the rent";
const DENTIST = "Book the dentist";
const PLANTS = "Water the plants";
const PASS = "Renew the pass";
const FORM = "Send the form";
const TITLES = [RENT, DENTIST, PLANTS, PASS, FORM];
const NATURAL = [RENT, DENTIST, PLANTS];
const UNSAVED = "Couldn't save that swap, so it was put back.";
const ELSEWHERE = "Your swaps changed on another device.";
const NOT_UNDONE = "Couldn't undo that swap. It is still in place.";

const TASKS = TITLES.map((title, i) => ({
  id: `t${i + 1}`,
  title,
  status: "needsAction",
  due: `2026-12-0${i + 1}T12:00:00Z`,
  list_name: "Tasks",
}));

const stored = (id: string, out: number, into: number): Swap => ({
  id,
  out_key: `task:t${out}`,
  in_key: `task:t${into}`,
  at: "2026-12-10T08:00:00Z",
});

interface Deferred<T> {
  promise: Promise<T>;
  resolve: (value: T) => void;
  reject: (error: Error) => void;
}

function deferred<T>(): Deferred<T> {
  const d = {} as Deferred<T>;
  d.promise = new Promise<T>((resolve, reject) => Object.assign(d, { resolve, reject }));
  return d;
}

type Call = "list" | "post" | "delete";

let host: HTMLDivElement;
let root: Root;
let swaps: Swap[];
let down: Set<string>;
let held: Partial<Record<Call, Deferred<unknown>>>;

function hold(call: Call): Deferred<unknown> {
  const d = deferred<unknown>();
  held[call] = d;
  return d;
}

function take(call: Call, otherwise: () => unknown): Promise<unknown> {
  const d = held[call];
  delete held[call];
  return d ? d.promise : Promise.resolve(otherwise());
}

function answer(path: string, options?: RequestInit): Promise<unknown> {
  const name = path.split("?")[0];
  if (down.has("everything") || down.has(name)) return Promise.reject(new Error(`no answer from ${name}`));
  if (name.startsWith("/home/swaps")) {
    if (options?.method === "DELETE") {
      return take("delete", () => {
        swaps = swaps.filter((s) => `/home/swaps/${s.id}` !== name);
        return null;
      });
    }
    if (options?.method === "POST") {
      return take("post", () => {
        const { out_key, in_key } = JSON.parse(String(options.body));
        const swap = { id: `s${swaps.length + 1}`, out_key, in_key, at: "2026-12-10T09:00:00Z" };
        swaps = [...swaps, swap];
        return swap;
      });
    }
    return take("list", () => ({ day: DAY, swaps: structuredClone(swaps) }));
  }
  const answers: Record<string, unknown> = {
    "/board/command": { needs: [], working: [], done: { succeeded: 0, failed: 0, latest: [], window_hours: 24 }, sessions: [] },
    "/board": { cards: [] },
    "/board/projects": { projects: [] },
    "/approvals": { approvals: [] },
    "/jobs": { jobs: [] },
    "/activity/summary": { now: { confirmations_pending: 0 } },
    "/record/digest": { lines: [], unreviewed: 0, omitted: 0 },
    "/calendar/today": { events: [] },
    "/tasks/lists": { lists: [{ id: "l1", title: "Tasks" }] },
    "/tasks/lists/l1/tasks": { tasks: structuredClone(TASKS) },
    "/homelab/services": { services: [] },
    "/vault/notes": { notes: [] },
  };
  return name in answers ? Promise.resolve(answers[name]) : Promise.reject(new Error(`unmocked ${path}`));
}

const settle = () => act(async () => void (await vi.advanceTimersByTimeAsync(0)));
const wait = (ms: number) => act(async () => void (await vi.advanceTimersByTimeAsync(ms)));

const text = (el: Node | null) => el?.textContent ?? "";
const pageHas = (words: string) => text(host).includes(words);
const buttons = (within: ParentNode = document.body) => [...within.querySelectorAll("button")];
const button = (label: string) => buttons().find((b) => text(b).trim() === label) ?? null;
const swapButton = (title: string) => host.querySelector<HTMLButtonElement>(`button[aria-label="Swap: ${title}"]`);
const anySwapButton = () => buttons().filter((b) => text(b).trim() === "Swap");
const panel = () => document.body.querySelector('[role="dialog"]');
const alert = () => document.body.querySelector('[role="alert"]');

function shown(): string[] {
  const page = host.cloneNode(true) as HTMLElement;
  page.querySelectorAll('[role="status"]').forEach((el) => el.remove());
  const words = text(page);
  return TITLES.filter((t) => words.includes(t)).sort((a, b) => words.indexOf(a) - words.indexOf(b));
}

const calls = (method: string) =>
  vi.mocked(apiFetch).mock.calls.filter(([path, o]) => path.startsWith("/home/swaps") && (o?.method ?? "GET") === method);
const posted = () => calls("POST").map(([, o]) => JSON.parse(String(o?.body)));
const deleted = () => calls("DELETE").map(([path]) => path);

async function press(el: Element | null, what = "the control") {
  expect(el, what).not.toBeNull();
  act(() => void el!.dispatchEvent(new MouseEvent("click", { bubbles: true })));
  await settle();
}

async function comeBack() {
  act(() => void document.dispatchEvent(new Event("visibilitychange")));
  await settle();
}

async function openHome(layout: "phone" | "desktop" = "phone") {
  window.matchMedia = ((query: string) => ({
    matches: layout === "phone" && query === PHONE_QUERY,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  })) as never;
  act(() => root.render(<HomePage />));
  await settle();
}

beforeEach(() => {
  vi.stubEnv("DEV", false);
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "setInterval", "clearInterval", "Date", "performance"] });
  vi.setSystemTime(new Date(2026, 11, 10, 9, 0, 0));
  localStorage.clear();
  swaps = [];
  down = new Set();
  held = {};
  vi.mocked(apiFetch).mockImplementation(answer);
  vi.mocked(gatewayFetch).mockImplementation(answer);
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
  vi.useRealTimers();
  vi.unstubAllEnvs();
  vi.mocked(apiFetch).mockReset();
  vi.mocked(gatewayFetch).mockReset();
});

describe("Home swaps", () => {
  it("asks for the swaps of the device's own day", async () => {
    await openHome();

    expect(calls("GET")[0][0]).toBe(`/home/swaps?day=${DAY}`);
    expect(shown()).toEqual(NATURAL);
  });

  it.each(["phone", "desktop"] as const)("posts the keys and shows the swap before the save answers on a %s", async (layout) => {
    await openHome(layout);
    const post = hold("post");

    await press(swapButton(RENT));

    expect(shown()).toEqual([PASS, DENTIST, PLANTS]);
    expect(posted()).toEqual([{ day: DAY, out_key: "task:t1", in_key: "task:t4" }]);

    post.resolve(stored("s1", 1, 4));
    await settle();
    expect(shown()).toEqual([PASS, DENTIST, PLANTS]);
    expect(pageHas(`Back tomorrow: ${RENT}`)).toBe(true);
  });

  it("swaps from the priority's panel too", async () => {
    await openHome();
    await press(buttons(host).find((b) => text(b).includes(DENTIST)) ?? null, "the second priority row");
    expect(text(panel())).toContain(`Swap brings in${PASS}`);

    await press(buttons(panel()!).find((b) => text(b).trim() === "Swap") ?? null, "Swap in the panel");

    expect(shown()).toEqual([RENT, PASS, PLANTS]);
    expect(posted()).toEqual([{ day: DAY, out_key: "task:t2", in_key: "task:t4" }]);
  });

  it("puts the old three back with a plain line when the save fails", async () => {
    await openHome();
    const post = hold("post");
    await press(swapButton(RENT));

    post.reject(new ApiError("HTTP 500", 500));
    await settle();

    expect(shown()).toEqual(NATURAL);
    expect(pageHas(UNSAVED)).toBe(true);
    expect(button("Undo")).toBeNull();
  });

  it("loads the swaps again after a 409 and says they changed on another device", async () => {
    await openHome();
    const post = hold("post");
    await press(swapButton(RENT));
    swaps = [stored("s9", 2, 4)];
    const loads = calls("GET").length;

    post.reject(new ApiError("HTTP 409", 409));
    await settle();

    expect(calls("GET")).toHaveLength(loads + 1);
    expect(shown()).toEqual([RENT, PASS, PLANTS]);
    expect(pageHas(ELSEWHERE)).toBe(true);
    expect(pageHas(UNSAVED)).toBe(false);
  });

  it("still offers Undo for the newest swap of the day after a reload", async () => {
    swaps = [stored("s1", 1, 4), stored("s2", 2, 5)];
    await openHome();
    expect(shown()).toEqual([PASS, FORM, PLANTS]);
    expect(pageHas(`Back tomorrow: ${DENTIST}`)).toBe(true);

    await press(button("Undo"), "Undo");

    expect(deleted()).toEqual(["/home/swaps/s2"]);
    expect(shown()).toEqual([PASS, DENTIST, PLANTS]);
  });

  it("counts an undo answered 404 as undone", async () => {
    swaps = [stored("s1", 1, 4)];
    await openHome();
    const gone = hold("delete");
    await press(button("Undo"), "Undo");

    gone.reject(new ApiError("HTTP 404", 404));
    await settle();

    expect(shown()).toEqual(NATURAL);
    expect(button("Undo")).toBeNull();
    expect(pageHas(NOT_UNDONE)).toBe(false);
    expect(pageHas(ELSEWHERE)).toBe(false);
  });

  it("keeps the swap in place when the undo fails", async () => {
    swaps = [stored("s1", 1, 4)];
    await openHome();
    const failing = hold("delete");
    await press(button("Undo"), "Undo");
    expect(shown()).toEqual(NATURAL);

    failing.reject(new ApiError("HTTP 500", 500));
    await settle();

    expect(shown()).toEqual([PASS, DENTIST, PLANTS]);
    expect(pageHas(NOT_UNDONE)).toBe(true);
    expect(button("Undo")).not.toBeNull();
  });

  it("loads the swaps again when the undo answers 409", async () => {
    swaps = [stored("s1", 1, 4)];
    await openHome();
    const older = hold("delete");
    await press(button("Undo"), "Undo");
    swaps = [stored("s1", 1, 4), stored("s2", 2, 5)];

    older.reject(new ApiError("HTTP 409", 409));
    await settle();

    expect(shown()).toEqual([PASS, FORM, PLANTS]);
    expect(pageHas(ELSEWHERE)).toBe(true);
  });

  it("shows the natural three and offers no Swap when the swaps cannot be loaded", async () => {
    swaps = [stored("s1", 1, 4)];
    down.add("/home/swaps");
    await openHome();

    expect(shown()).toEqual(NATURAL);
    expect(swapButton(RENT)).toBeNull();
    expect(anySwapButton()).toEqual([]);
    expect(button("Undo")).toBeNull();

    await press(buttons(host).find((b) => text(b).includes(RENT)) ?? null, "the first priority row");
    expect(panel()).not.toBeNull();
    expect(anySwapButton()).toEqual([]);
  });

  it("does nothing on a second tap within half a second", async () => {
    await openHome();
    await press(swapButton(RENT));
    await wait(499);
    expect(swapButton(PASS)!.disabled).toBe(false);

    await press(swapButton(PASS));
    expect(posted()).toHaveLength(1);
    expect(shown()).toEqual([PASS, DENTIST, PLANTS]);

    await wait(1);
    await press(swapButton(PASS));
    expect(posted()).toHaveLength(2);
    expect(shown()).toEqual([FORM, DENTIST, PLANTS]);
  });

  it.each([
    ["the tab becomes visible", () => comeBack()],
    ["the screen's refresh runs", () => wait(60_000)],
  ])("shows another device's swap when %s", async (_name, refresh) => {
    await openHome();
    swaps = [stored("s1", 1, 4)];

    await refresh();

    expect(shown()).toEqual([PASS, DENTIST, PLANTS]);
  });

  it("keeps a saved swap when a load sent before the tap answers late with the old list", async () => {
    await openHome();
    const late = hold("list");
    await comeBack();
    await press(swapButton(RENT));

    late.resolve({ day: DAY, swaps: [] });
    await settle();

    expect(shown()).toEqual([PASS, DENTIST, PLANTS]);
  });

  it("keeps a saved swap when a load sent during the save answers late with the old list", async () => {
    await openHome();
    const post = hold("post");
    await press(swapButton(RENT));
    const late = hold("list");
    await comeBack();

    post.resolve(stored("s1", 1, 4));
    await settle();
    late.resolve({ day: DAY, swaps: [] });
    await settle();

    expect(shown()).toEqual([PASS, DENTIST, PLANTS]);
  });

  it("keeps an undo when a load sent during it answers late with the old list", async () => {
    swaps = [stored("s1", 1, 4)];
    await openHome();
    const undone = hold("delete");
    await press(button("Undo"), "Undo");
    const late = hold("list");
    await comeBack();

    undone.resolve(null);
    await settle();
    late.resolve({ day: DAY, swaps: [stored("s1", 1, 4)] });
    await settle();

    expect(shown()).toEqual(NATURAL);
  });
});

describe("Home when loading fails", () => {
  it("says the first load failed and never that there is nothing", async () => {
    down.add("everything");
    await openHome();

    expect(text(alert())).toContain("Couldn't load today.");
    expect(text(alert())).toContain("Sazed didn't answer.");
    expect(pageHas("Nothing new")).toBe(false);
    expect(pageHas("Nothing is lined up")).toBe(false);
    expect(button("Try again")).not.toBeNull();
  });

  it("stays on the failure, ready to try once more, while Sazed is still away", async () => {
    down.add("everything");
    await openHome();

    await press(button("Try again"), "Try again");

    expect(text(alert())).toContain("Couldn't load today.");
    expect(button("Try again")!.disabled).toBe(false);
  });

  it("loads the day and its swaps when Try again is pressed", async () => {
    swaps = [stored("s1", 1, 4)];
    down.add("everything");
    await openHome();
    down.clear();

    await press(button("Try again"), "Try again");

    expect(alert()).toBeNull();
    expect(shown()).toEqual([PASS, DENTIST, PLANTS]);
    expect(button("Undo")).not.toBeNull();
    expect(swapButton(DENTIST)).not.toBeNull();
  });

  it("names a failed tasks load instead of saying nothing is lined up", async () => {
    down.add("/tasks/lists");
    await openHome();

    expect(pageHas("Couldn't load your tasks")).toBe(true);
    expect(pageHas("Nothing is lined up")).toBe(false);
  });

  it("names a failed board load instead of saying nothing is new", async () => {
    down.add("/board");
    await openHome();

    expect(pageHas("Couldn't load what happened since you last looked")).toBe(true);
    expect(pageHas("Nothing new")).toBe(false);
  });

  it("names a failed load of chat confirmations", async () => {
    down.add("/activity/summary");
    await openHome();

    expect(text(host)).toMatch(/Couldn't (load|check)/);
  });
});
