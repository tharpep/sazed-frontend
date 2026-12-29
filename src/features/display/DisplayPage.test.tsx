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
vi.mock("./useVoice", () => ({
  useVoice: () => ({ phase: "idle", exchanges: [], exchange: null, engaged: false, turnEndedAt: 0, canListen: false, tapMic: () => undefined }),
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

async function open(kiosk = false) {
  Object.assign(window, { innerWidth: 869, innerHeight: 411 });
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

  it("asks for nothing it does not show", async () => {
    await open();
    expect(asked()).not.toEqual(expect.arrayContaining(["/vault/notes"]));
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

  it("gives the clock its own width on the side it sits on", async () => {
    vi.setSystemTime(new Date(2026, 11, 10, 9, 0));
    await open(true);
    await wait(130_000);

    expect(host.querySelector('[data-face="far"]')!.className).toContain("grid-cols-[minmax(0,1fr)_auto]");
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
