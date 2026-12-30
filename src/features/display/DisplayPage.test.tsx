// @vitest-environment happy-dom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/api/client", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/api/client")>()),
  apiFetch: vi.fn(),
  gatewayFetch: vi.fn(),
}));
vi.mock("./useDisplayFeed", () => ({
  useDisplayFeed: () => ({ events: [], mail: null, services: [], mediaFree: null, weather: null, online: true }),
}));
const voice = vi.hoisted(() => ({ screen: (): string[] => [] }));
vi.mock("./useVoice", () => ({
  useVoice: ({ screen }: { screen: () => string[] }) => {
    voice.screen = screen;
    return { phase: "idle", exchanges: [], exchange: null, engaged: false, turnEndedAt: 0, canListen: false, tapMic: () => undefined };
  },
}));
vi.mock("./TalkBar", () => ({ TalkBar: () => null }));

import { apiFetch, gatewayFetch } from "@/api/client";
import { readLastLookedEpochMs, writeLastLookedEpochMs } from "@/features/home/lastLooked";

import { DisplayPage } from "./DisplayPage";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const at = (h: number, m = 0) => new Date(2026, 11, 10, h, m).toISOString();
const NOW = new Date(2026, 11, 10, 8, 0);
const TASKS = ["Pay the rent", "Book the dentist", "Water the plants", "Renew the pass"].map((title, i) => ({
  id: `t${i + 1}`,
  title,
  status: "needsAction",
  due: `2026-12-0${i + 1}T12:00:00Z`,
  list_name: "Tasks",
}));

let host: HTMLDivElement;
let root: Root;
let down: Set<string>;
let server: Record<string, unknown>;

function answer(path: string): Promise<unknown> {
  const name = path.split("?")[0];
  if (down.has("everything") || down.has(name)) return Promise.reject(new Error(`no answer from ${name}`));
  return name in server ? Promise.resolve(structuredClone(server[name])) : Promise.reject(new Error(`unmocked ${path}`));
}

const settle = () => act(async () => void (await vi.advanceTimersByTimeAsync(0)));
const wait = (ms: number) => act(async () => void (await vi.advanceTimersByTimeAsync(ms)));
const words = () => host.textContent ?? "";
const asked = () => [...vi.mocked(apiFetch).mock.calls, ...vi.mocked(gatewayFetch).mock.calls].map(([path]) => path.split("?")[0]);

const far = () => host.querySelector('[data-face="far"]')!;
const BOXES: [string, [number, number]][] = [
  ["widget", [480, 260]],
  ["tiny", [260, 160]],
];
const OLD = "Couldn't refresh. Some lines are from ";

async function open(kiosk = false, [innerWidth, innerHeight] = [869, 411]) {
  Object.assign(window, { innerWidth, innerHeight });
  window.matchMedia = ((query: string) => ({
    matches: kiosk && query === "(pointer: coarse)",
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  })) as never;
  act(() => root.render(<DisplayPage />));
  await settle();
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "setInterval", "clearInterval", "Date", "performance"] });
  vi.setSystemTime(NOW);
  vi.stubGlobal("ResizeObserver", class { observe() {} disconnect() {} });
  localStorage.clear();
  down = new Set();
  server = {
    "/board/command": { needs: [], working: [], done: { succeeded: 0, failed: 0, latest: [], window_hours: 24 }, sessions: [] },
    "/board": { cards: [] },
    "/approvals": { approvals: [] },
    "/activity/summary": { now: { confirmations_pending: 0 } },
    "/calendar/today": { events: [{ id: "e1", title: "Haircut", start: at(14), end: at(15), all_day: false }] },
    "/tasks/lists": { lists: [{ id: "l1", title: "Tasks" }] },
    "/tasks/lists/l1/tasks": { tasks: TASKS },
    "/homelab/services": { services: [] },
    "/home/swaps": { day: "2026-12-10", swaps: [] },
    "/vault/notes": { notes: [] },
    "/routines": { routines: [] },
  };
  vi.mocked(apiFetch).mockReset().mockImplementation(answer);
  vi.mocked(gatewayFetch).mockReset().mockImplementation(answer);
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("the Display's morning", () => {
  it("shows Home's three priorities, the next dated thing and the last day's changes", async () => {
    await open();

    expect(words()).toContain("FirstPay the rent");
    expect(words()).toContain("ThenBook the dentist");
    expect(words()).toContain("ThenWater the plants");
    expect(words()).not.toContain("Renew the pass");
    expect(words()).toContain("14:00Haircut");
    expect(words()).toContain("In the last 24 hours: ");
  });

  it("shows a swap made on another device within a minute", async () => {
    await open();
    server["/home/swaps"] = { day: "2026-12-10", swaps: [{ id: "s1", out_key: "task:t1", in_key: "task:t4", at: at(8) }] };
    await wait(60_000);

    expect(words()).toContain("FirstRenew the pass");
    expect(words()).not.toContain("Pay the rent");
  });

  it("never counts as having looked at Home", async () => {
    const looked = NOW.getTime() - 5 * 3_600_000;
    writeLastLookedEpochMs(looked);
    await open();
    act(() => void window.dispatchEvent(new Event("pagehide")));

    expect(readLastLookedEpochMs()).toBe(looked);
    expect(words()).toContain("In the last 24 hours: ");
  });

  it("says nothing is lined up only when no line is", async () => {
    server["/tasks/lists/l1/tasks"] = { tasks: [] };
    await open();
    expect(words()).toContain("14:00Haircut");
    expect(words()).not.toContain("Nothing is lined up");
  });

  it("keeps a loaded question when approvals did not load, and says so", async () => {
    down.add("/approvals");
    server["/activity/summary"] = { now: { confirmations_pending: 2 } };
    await open();
    expect(words()).toContain("Answer2 things wait for you");
    expect(words()).toContain("Couldn't load approvals.");
  });

  it("names the day its old lines are from, and drops yesterday's all-day event", async () => {
    server["/calendar/today"] = { events: [{ id: "e2", title: "Book fair", start: "2026-12-10", end: "2026-12-11", all_day: true }] };
    server["/tasks/lists/l1/tasks"] = { tasks: [] };
    await open();
    expect(words()).toContain("FirstBook fair");

    down.add("/calendar/today");
    vi.setSystemTime(new Date(2026, 11, 11, 8, 0));
    await wait(60_000);
    expect(words()).toContain(`${OLD}yesterday at 08:00.`);
    expect(words()).not.toContain("Book fair");
  });

  it("says the board did not load when a swap took out the only task", async () => {
    server["/tasks/lists/l1/tasks"] = { tasks: [TASKS[0]] };
    server["/calendar/today"] = { events: [] };
    server["/home/swaps"] = { day: "2026-12-10", swaps: [{ id: "s1", out_key: "task:t1", in_key: "item:c1", at: at(8) }] };
    down.add("/board");
    await open();
    expect(words()).toContain("CheckCouldn't load your board");
    expect(words()).not.toContain("Nothing is lined up");
  });

  it("asks for nothing it does not show", async () => {
    await open();
    const notes = vi.mocked(gatewayFetch).mock.calls.map(([path]) => path).filter((path) => path.startsWith("/vault/notes"));
    expect(notes.length).toBeGreaterThan(0);
    expect(notes.every((path) => path.includes("back=true"))).toBe(true);
    expect(asked()).not.toEqual(expect.arrayContaining(["/jobs"]));
    expect(asked()).not.toEqual(expect.arrayContaining(["/board/projects"]));
    expect(asked()).not.toEqual(expect.arrayContaining(["/record/digest"]));
  });

  it("offers Try again when nothing loads, and loads on the press", async () => {
    down.add("everything");
    await open();
    expect(words()).toContain("Couldn't load today. Sazed didn't answer.");
    expect(words()).not.toContain("Nothing is lined up");

    down.clear();
    const again = [...host.querySelectorAll("button")].find((b) => b.textContent === "Try again")!;
    act(() => again.dispatchEvent(new MouseEvent("click", { bubbles: true })));
    await settle();
    expect(words()).toContain("FirstPay the rent");
  });
});

describe("the Display from across the room", () => {
  it("shows the first priority, the dated thing and what comes next", async () => {
    await open(true);
    await wait(130_000);

    const far = host.querySelector('[data-face="far"]')!.textContent!;
    expect(far).toContain("08:02Thursday 10 December");
    expect(far).toContain("FirstPay the rent14:00HaircutThenBook the dentist");
  });

  it("says what is due again when there is room, never that nothing is lined up", async () => {
    server["/tasks/lists/l1/tasks"] = { tasks: [] };
    server["/calendar/today"] = { events: [] };
    server["/board"] = { columns: {} };
    const bins = { id: "b", title: "Put the bins out", rhythm: { from: "weekday", weekday: 4 }, last_done: null, next: "2026-12-10", gaps: [], ticked_today: false, rev: 1 };
    server["/routines"] = { routines: [bins] };
    await open(true);
    await wait(130_000);
    expect(far().textContent).toContain("DuePut the bins out");
    expect(far().textContent).not.toContain("Nothing is lined up");
  });

  it("gives the clock its own width on the side it sits on", async () => {
    vi.setSystemTime(new Date(2026, 11, 10, 9, 0));
    await open(true);
    await wait(130_000);

    expect(host.querySelector('[data-face="far"]')!.className).toContain("grid-cols-[minmax(0,1fr)_auto]");
  });

  it("gives a spoken question the three lines on the screen", async () => {
    await open(true);
    expect(voice.screen()).toHaveLength(4);
    await wait(130_000);
    expect(voice.screen()).toEqual(["Today: First Pay the rent", "Today: 14:00 Haircut", "Today: Then Book the dentist"]);
  });

  it("names a waiting list that did not load beside a service that is down", async () => {
    down.add("/approvals");
    server["/homelab/services"] = { services: [{ id: "kb", name: "Knowledge base", live: { up: false } }] };
    await open(true);
    await wait(130_000);
    expect(far().textContent).toContain("DownKnowledge base. Couldn't load approvals");
  });

  it("says when its lines are old", async () => {
    await open(true);
    down.add("/calendar/today");
    await wait(130_000);
    expect(far().textContent).toContain(`${OLD}08:00.`);
  });

  it("says the board did not load beside a task that did", async () => {
    down.add("/board");
    await open(true);
    await wait(130_000);
    expect(far().textContent).toContain("FirstPay the rent");
    expect(far().textContent).toContain("Couldn't load your board.");
  });

  it("says what did not load, never that nothing is lined up", async () => {
    server["/tasks/lists/l1/tasks"] = { tasks: [] };
    server["/calendar/today"] = { events: [] };
    down.add("/board");
    await open(true);
    await wait(130_000);

    const far = host.querySelector('[data-face="far"]')!.textContent!;
    expect(far).toContain("Check");
    expect(far).not.toContain("Nothing is lined up");
  });
});

describe("the Display in a small box", () => {
  it.each(BOXES)("says it is not up to date in the %s when only the calendar did not load", async (_, box) => {
    down.add("/calendar/today");
    await open(false, box);
    expect(words()).toContain("Pay the rent");
    expect(words()).toContain("Not up to date");
  });

  it.each(BOXES)("says so in the %s when nothing loads, and when its lines are old", async (_, box) => {
    down.add("everything");
    await open(false, box);
    expect(words()).toContain("Couldn't load today.");

    down.clear();
    await wait(60_000);
    expect(words()).toContain("Pay the rent");
    expect(words()).not.toContain("Not up to date");

    down.add("everything");
    await wait(60_000);
    expect(words()).toContain("Not up to date");
  });
});
