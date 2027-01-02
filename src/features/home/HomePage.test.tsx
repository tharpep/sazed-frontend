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

type Call = "list" | "post" | "delete" | "action" | "command";

let host: HTMLDivElement;
let root: Root;
let swaps: Swap[];
let down: Set<string>;
let server: Record<string, unknown>;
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
  if (options?.method === "POST") return take("action", () => ({}));
  if (name === "/board/command" && held.command) return take("command", () => null);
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
    "/routines": { routines: [] },
  };
  if (name in server) return Promise.resolve(structuredClone(server[name]));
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
  server = {};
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

const needing = (over: Record<string, unknown>) => ({
  id: "item:1",
  kind: "item",
  title: "Ship the change",
  stage: "needs_me",
  next: "",
  actions: [],
  question: null,
  job_status: null,
  job_id: null,
  ...over,
});

const asking = (question: string, id = "item:1") =>
  needing({ id, question, actions: [{ id: "answer", label: "Answer", takes_text: true }] });

const HELD = {
  id: "h1",
  kind: "held_action",
  title: "Delete the file",
  created_at: "2026-12-10T08:00:00Z",
  expires_at: null,
  tool: "delete_file",
  actor: "chat",
  reason: null,
  args: {},
};

function serveCommand(over: Record<string, unknown>) {
  server["/board/command"] = {
    needs: [],
    working: [],
    done: { succeeded: 0, failed: 0, latest: [], window_hours: 24 },
    sessions: [],
    ...over,
  };
}

const openWaiting = () => press(button("Answer"), "Answer on Home");
const closePanel = () => press(document.body.querySelector('button[aria-label="Close"]'), "Close");
const panelTitle = () => text(panel()?.querySelector("h2") ?? null);
const inPanel = (label: string) => buttons(panel()!).find((b) => text(b).trim() === label) ?? null;
const answerBox = (question: string) =>
  document.body.querySelector<HTMLTextAreaElement>(`textarea[aria-label="Your answer to: ${question}"]`);
const actionPosts = () =>
  vi
    .mocked(apiFetch)
    .mock.calls.filter(([path, o]) => o?.method === "POST" && !path.startsWith("/home/swaps"))
    .map(([path]) => path);

async function type(box: HTMLTextAreaElement | null, words: string) {
  expect(box, "the answer box").not.toBeNull();
  const set = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value")!.set!;
  act(() => {
    set.call(box, words);
    box!.dispatchEvent(new Event("input", { bubbles: true }));
  });
  await settle();
}

describe("Home answers", () => {
  it("opens the same card's next question with an empty box after a send", async () => {
    serveCommand({ needs: [asking("Which branch?")] });
    await openHome();
    await openWaiting();
    await type(answerBox("Which branch?"), "main");
    const post = hold("action");
    await press(inPanel("Send answer"), "Send answer");

    serveCommand({ needs: [asking("Which base?")] });
    post.resolve({});
    await settle();
    await openWaiting();

    expect(answerBox("Which base?")!.value).toBe("");
    expect(inPanel("Send answer")).not.toBeNull();
    expect(inPanel("Sending…")).toBeNull();
  });

  it("sends the tapped choice and nothing typed beside it", async () => {
    serveCommand({ needs: [{ ...asking("Which branch?"), choices: ["main", "release"] }] });
    await openHome();
    await openWaiting();
    await type(answerBox("Which branch?"), "neither");
    await press(inPanel("release"), "release");

    const sent = vi.mocked(apiFetch).mock.calls.filter(([path, o]) => o?.method === "POST" && path.includes("/actions/answer"));
    expect(sent.map(([, o]) => JSON.parse(String(o!.body)))).toEqual([{ text: "release" }]);
  });

  it("takes no second tap while the answered question is still on the list", async () => {
    serveCommand({ needs: [{ ...asking("Which branch?"), choices: ["main", "release"] }, asking("Which day?", "item:2")] });
    await openHome();
    await openWaiting();
    const post = hold("action");
    await press(inPanel("release"), "release");
    const reading = hold("command");
    post.resolve({});
    await settle();

    expect(inPanel("main")!.disabled).toBe(true);

    reading.resolve(server["/board/command"]);
    await settle();
    expect(inPanel("main")!.disabled).toBe(false);
  });

  it("does the same in a panel that stays open because another question waits", async () => {
    const other = asking("Which day?", "item:2");
    serveCommand({ needs: [asking("Which branch?"), other] });
    await openHome();
    await openWaiting();
    await type(answerBox("Which branch?"), "main");
    const post = hold("action");
    await press(inPanel("Send answer"), "Send answer");

    serveCommand({ needs: [asking("Which base?"), other] });
    post.resolve({});
    await settle();

    expect(answerBox("Which base?")!.value).toBe("");
    expect(inPanel("Sending…")).toBeNull();
    expect(buttons(panel()!).filter((b) => text(b).trim() === "Send answer")).toHaveLength(2);
  });

  it.each<[string, Error, string]>([
    ["a 409", new ApiError(JSON.stringify({ detail: "Already answered." }), 409), "That wasn't sent. Sazed refused it: Already answered."],
    ["a network failure", new TypeError("Failed to fetch"), "Sazed didn't answer. It may have been sent."],
    ["a 502", new ApiError("Bad Gateway", 502), "Sazed didn't answer. It may have been sent."],
  ])("shows the note on reopening when a send fails after the panel closed: %s", async (_name, error, note) => {
    serveCommand({ needs: [asking("Which branch?")] });
    await openHome();
    await openWaiting();
    await type(answerBox("Which branch?"), "main");
    const post = hold("action");
    await press(inPanel("Send answer"), "Send answer");
    await closePanel();
    expect(panel()).toBeNull();

    post.reject(error);
    await settle();
    await openWaiting();

    expect(text(alert())).toContain(note);
    expect(inPanel("Sending…")).toBeNull();
  });

  it("stops waiting for a send that never answers after 10 seconds", async () => {
    serveCommand({ needs: [asking("Which branch?")] });
    await openHome();
    await openWaiting();
    await type(answerBox("Which branch?"), "main");
    hold("action");
    await press(inPanel("Send answer"), "Send answer");

    await wait(9_999);
    expect(inPanel("Sending…")).not.toBeNull();
    await wait(1);

    expect(inPanel("Sending…")).toBeNull();
    expect(text(alert())).toContain("Sazed didn't answer. It may have been sent.");
    expect(answerBox("Which branch?")!.value).toBe("main");
  });
});

const guarded = (el: Element) => el.parentElement!.closest(".pointer-events-none") !== null;
const named = (label: string) => document.body.querySelector<HTMLButtonElement>(`button[aria-label="${label}"]`);

describe("Home's Approve and Deny while the panel settles", () => {
  it("guards a card's buttons on opening, then lets a tap through", async () => {
    const actions = [
      { id: "approve", label: "Approve", takes_text: false },
      { id: "decline", label: "Deny", takes_text: false },
    ];
    serveCommand({ needs: [needing({ actions, job_status: "needs_approval" })] });
    await openHome();
    await openWaiting();

    expect(guarded(inPanel("Approve")!)).toBe(true);
    expect(guarded(inPanel("Deny")!)).toBe(true);

    await wait(1000);
    expect(guarded(inPanel("Approve")!)).toBe(false);
    expect(guarded(inPanel("Deny")!)).toBe(false);
    await press(inPanel("Approve"), "Approve");
    expect(actionPosts()).toEqual(["/board/item%3A1/actions/approve"]);
  });

  it("guards a question's choices when the one above it goes", async () => {
    const choosing = (question: string, id: string) => ({ ...asking(question, id), choices: [`${id} yes`, `${id} no`] });
    serveCommand({ needs: [choosing("Which branch?", "item:1"), choosing("Which base?", "item:2")] });
    await openHome();
    await openWaiting();
    expect(guarded(inPanel("item:2 no")!)).toBe(true);
    await wait(1000);
    expect(guarded(inPanel("item:2 no")!)).toBe(false);

    serveCommand({ needs: [choosing("Which base?", "item:2")] });
    await comeBack();

    expect(guarded(inPanel("item:2 no")!)).toBe(true);
  });

  it("guards a held action's buttons again when a question arrives above them", async () => {
    server["/approvals"] = { approvals: [HELD] };
    await openHome();
    await openWaiting();
    await wait(1000);
    expect(guarded(named("Approve Delete the file")!)).toBe(false);

    serveCommand({ needs: [asking("Which branch?")] });
    await comeBack();

    expect(guarded(named("Approve Delete the file")!)).toBe(true);
    expect(guarded(named("Deny Delete the file")!)).toBe(true);

    await wait(1000);
    expect(guarded(named("Approve Delete the file")!)).toBe(false);
    await press(named("Approve Delete the file"), "Approve");
    expect(actionPosts()).toEqual(["/approvals/h1/approve"]);
  });
});

describe("Home's panel titles", () => {
  it.each([
    ["/board/command", "Couldn't load questions for you"],
    ["/activity/summary", "Couldn't load chat confirmations"],
  ])("says what did not load, never that nothing waits, when %s is down", async (source, title) => {
    down.add(source);
    server["/approvals"] = { approvals: [HELD] };
    await openHome();
    await openWaiting();

    server["/approvals"] = { approvals: [] };
    await comeBack();

    expect(panelTitle()).toBe(title);
    expect(text(panel())).not.toContain("Nothing waits for you");
  });

  it("says what a card is under its title, and the step it waits for", async () => {
    server = {
      "/tasks/lists/l1/tasks": { tasks: [] },
      "/board": { cards: [{ id: "item:c1", title: "Wake the PC", stage: "next", next: "Ready to start", rank: 1, about: "Arm one adapter." }] },
    };
    await openHome();
    await press(buttons(host).find((b) => text(b).includes("Wake the PC")) ?? null, "the card's row");

    expect(text(panel())).toContain("Arm one adapter.");
    expect(text(panel())).toContain("Ready to start");
  });

  it("titles a priority that left the list No longer on your list", async () => {
    await openHome();
    await press(buttons(host).find((b) => text(b).includes(DENTIST)) ?? null, "the second priority row");
    expect(panelTitle()).toBe(DENTIST);

    server["/tasks/lists/l1/tasks"] = { tasks: TASKS.filter((t) => t.title !== DENTIST) };
    await comeBack();

    expect(panelTitle()).toBe("No longer on your list");
  });
});

describe("Home with one task list down", () => {
  const TWO_LISTS = { lists: [{ id: "l1", title: "Tasks" }, { id: "l2", title: "More" }] };

  it.each(["phone", "desktop"] as const)("says tasks did not load and shows the ones that did on a %s", async (layout) => {
    server["/tasks/lists"] = TWO_LISTS;
    down.add("/tasks/lists/l2/tasks");
    await openHome(layout);

    expect(pageHas("Couldn't load your tasks")).toBe(true);
    expect(shown()).toEqual(NATURAL);
  });

  it("never says nothing is lined up when the list that loaded is empty", async () => {
    server["/tasks/lists"] = TWO_LISTS;
    server["/tasks/lists/l1/tasks"] = { tasks: [] };
    down.add("/tasks/lists/l2/tasks");
    await openHome();

    expect(pageHas("Couldn't load your tasks")).toBe(true);
    expect(pageHas("Nothing is lined up")).toBe(false);
  });
});

describe("Home sessions not heard from", () => {
  const quiet = {
    session_id: "s1",
    host: "laptop",
    cwd: null,
    repo: "app",
    branch: "feature/quiet",
    started_at: new Date(2026, 11, 10, 7, 0).toISOString(),
    last_heard_at: new Date(2026, 11, 10, 8, 30).toISOString(),
    ended_at: null,
    state: "running",
    status: "not_heard_from",
    doing: "Writing the parser",
    doing_source: null,
    doing_at: null,
    question: null,
    link: { status: "none", card_id: null, candidates: [] },
    card: null,
    project: null,
    pr: null,
  };

  it.each(["phone", "desktop"] as const)("shows the warning on a %s", async (layout) => {
    serveCommand({ sessions: [quiet] });
    await openHome(layout);
    if (layout === "phone") {
      await press(buttons(host).find((b) => text(b).includes("Running, approvals, notes")) ?? null, "the fold");
    }

    expect(pageHas("feature/quiet")).toBe(true);
    expect(pageHas("not heard from · last heard 30 min ago")).toBe(true);
  });
});

describe("Home swap saves that get no answer", () => {
  const UNANSWERED = "Sazed didn't answer, so that change may or may not be saved.";

  it("gives up after 10 seconds, loads the swaps again and shows what was stored", async () => {
    await openHome();
    hold("post");
    await press(swapButton(RENT));
    swaps = [stored("s1", 1, 4)];
    const loads = calls("GET").length;

    await wait(9_999);
    expect(pageHas(UNANSWERED)).toBe(false);
    expect(calls("GET")).toHaveLength(loads);

    await wait(1);
    expect(pageHas(UNANSWERED)).toBe(false);
    expect(pageHas("Couldn't save that swap")).toBe(false);
    expect(calls("GET")).toHaveLength(loads + 1);
    expect(shown()).toEqual([PASS, DENTIST, PLANTS]);
    expect(button("Undo")!.disabled).toBe(false);
  });

  it("says the swap was put back when the reload shows it was never stored", async () => {
    await openHome();
    const before = shown();
    hold("post");
    await press(swapButton(RENT));

    await wait(10_000);

    expect(pageHas(UNANSWERED)).toBe(false);
    expect(pageHas("Couldn't save that swap, so it was put back.")).toBe(true);
    expect(shown()).toEqual(before);
  });

  it("says it does not know when the reload fails too", async () => {
    await openHome();
    hold("post");
    await press(swapButton(RENT));
    down.add("/home/swaps");

    await wait(10_000);
    expect(pageHas(UNANSWERED)).toBe(true);

    down.clear();
    await comeBack();
    expect(pageHas(UNANSWERED)).toBe(false);
  });

  it("says nothing about an undo that was stored after all", async () => {
    swaps = [stored("s1", 1, 4)];
    await openHome();
    hold("delete");
    await press(button("Undo"), "Undo");
    swaps = [];

    await wait(10_000);

    expect(pageHas(UNANSWERED)).toBe(false);
    expect(pageHas(NOT_UNDONE)).toBe(false);
    expect(button("Undo")).toBeNull();
  });

  it("does not call the old list the latest when the reload after a conflict fails", async () => {
    await openHome();
    const post = hold("post");
    await press(swapButton(RENT));
    down.add("/home/swaps");
    post.reject(new ApiError("taken", 409));
    await settle();

    expect(pageHas(ELSEWHERE)).toBe(false);
    expect(pageHas("Couldn't save that swap, so it was put back.")).toBe(true);
  });

  it("says the swap is still in place when an undo was never stored", async () => {
    swaps = [stored("s1", 1, 4)];
    await openHome();
    hold("delete");
    await press(button("Undo"), "Undo");
    const loads = calls("GET").length;

    await wait(10_000);

    expect(pageHas(NOT_UNDONE)).toBe(true);
    expect(calls("GET")).toHaveLength(loads + 1);
    expect(shown()).toEqual([PASS, DENTIST, PLANTS]);
    expect(button("Undo")!.disabled).toBe(false);
  });
});
