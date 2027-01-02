// @vitest-environment happy-dom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/api/activity", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/api/activity")>()),
  streamActivity: vi.fn(),
}));
vi.mock("@/api/client", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/api/client")>()),
  apiFetch: vi.fn(),
}));

import { streamActivity, type StreamHandlers } from "@/api/activity";
import { apiFetch } from "@/api/client";
import { JobSheet } from "@/features/jobs/JobSheet";
import type { News } from "@/lib/liveStream";

import { useLiveLoad } from "./useLiveLoad";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

interface Conn {
  handlers: StreamHandlers & { onSessions?: (ids: string[]) => void };
  signal: AbortSignal;
  drop: () => void;
  over: boolean;
}

const conns: Conn[] = [];
const last = () => conns[conns.length - 1];
const openNow = () => conns.filter((c) => !c.over && !c.signal.aborted).length;

let host: HTMLDivElement;
let root: Root;
let mounted = false;

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date("2030-06-01T00:00:00Z"));
  conns.length = 0;
  vi.mocked(apiFetch).mockReset();
  vi.mocked(streamActivity).mockReset();
  vi.mocked(streamActivity).mockImplementation(
    (_after, handlers, signal) =>
      new Promise<void>((resolve, reject) => {
        const conn: Conn = {
          handlers,
          signal,
          over: false,
          drop: () => {
            conn.over = true;
            resolve();
          },
        };
        signal.addEventListener("abort", () => reject(new Error("aborted")));
        conns.push(conn);
      }),
  );
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  mounted = true;
});

function unmount() {
  if (mounted) act(() => root.unmount());
  mounted = false;
}

afterEach(() => {
  unmount();
  document.body.innerHTML = "";
  vi.restoreAllMocks();
  vi.useRealTimers();
});

async function advance(ms = 0) {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(ms);
  });
}

async function does(fn: () => void) {
  await act(async () => {
    fn();
    await vi.advanceTimersByTimeAsync(0);
  });
}

const ready = () => does(() => last().handlers.onReady());
const drop = () => does(() => last().drop());
const step = (job = "j-1") => last().handlers.onStep({ job, at: "2030-06-01T00:00:00Z", event: {} });
const activity = (job?: string) =>
  last().handlers.onEvent({ id: 1, at: "2030-06-01T00:00:00Z", kind: "job", title: "x", status: "ok", trace: null, refs: job ? { job } : {}, duration_ms: null });
const sessions = (ids: string[]) => last().handlers.onSessions?.(ids);

function hide(hidden: boolean) {
  vi.spyOn(document, "hidden", "get").mockReturnValue(hidden);
  vi.spyOn(document, "visibilityState", "get").mockReturnValue(hidden ? "hidden" : "visible");
  return does(() => void document.dispatchEvent(new Event("visibilitychange")));
}

const QUICK = 3000;
const SLOW = 15_000;
const FAR = 600_000;

type Opts = Parameters<typeof useLiveLoad>[1];

const at: number[] = [];
const load = () => void at.push(Date.now());
const steps = (news: News) => news.kind === "step";

function Probe({ opts }: { opts: Opts }) {
  useLiveLoad(load, opts);
  return null;
}

async function show(over: Partial<Opts> = {}) {
  await does(() => root.render(createElement(Probe, { opts: { hears: steps, quickMs: QUICK, slowMs: SLOW, ...over } })));
}

describe("useLiveLoad", () => {
  beforeEach(() => {
    at.length = 0;
  });

  it("loads once on mount, and not again for the first ready", async () => {
    await show({ quickMs: FAR, slowMs: FAR });
    expect(at).toHaveLength(1);
    await ready();
    expect(at).toHaveLength(1);
  });

  it("loads at once on a notice it hears, once, and not on one it does not", async () => {
    const hears = vi.fn(steps);
    await show({ hears, quickMs: FAR, slowMs: FAR });
    await ready();
    await advance(2000);
    await does(() => sessions(["s1"]));
    await does(() => activity("j-1"));
    await advance(2000);
    expect(at).toHaveLength(1);
    expect(hears).toHaveBeenCalledWith({ kind: "sessions", ids: ["s1"] });
    await does(() => step());
    expect(at).toHaveLength(2);
    await advance(10_000);
    expect(at).toHaveLength(2);
  });

  it("gives a burst of 20 notices one load at once, then at most one a second, with one after the last", async () => {
    await show({ quickMs: FAR, slowMs: FAR });
    await ready();
    await advance(5000);
    const began = Date.now();
    await does(() => step());
    expect(at.slice(1)).toEqual([began]);
    for (let i = 1; i < 20; i++) {
      await advance(100);
      await does(() => step());
    }
    const lastNotice = Date.now();
    await advance(10_000);
    const runs = at.slice(1);
    runs.slice(1).forEach((t, i) => expect(t - runs[i]).toBeGreaterThanOrEqual(1000));
    expect(runs[runs.length - 1]).toBeGreaterThanOrEqual(lastNotice);
    expect(runs[runs.length - 1]).toBeLessThanOrEqual(lastNotice + 1000);
    expect(runs.length).toBeGreaterThanOrEqual(2);
    expect(runs.length).toBeLessThanOrEqual(4);
  });

  it("gives 20 notices at one instant two loads: one at once and one after", async () => {
    await show({ quickMs: FAR, slowMs: FAR });
    await ready();
    await advance(5000);
    await does(() => {
      for (let i = 0; i < 20; i++) step();
    });
    expect(at).toHaveLength(2);
    await advance(1000);
    expect(at).toHaveLength(3);
    await advance(10_000);
    expect(at).toHaveLength(3);
  });

  it("loads every quickMs while there is no connection", async () => {
    await show();
    for (const count of [2, 3, 4]) {
      await advance(QUICK);
      expect(at).toHaveLength(count);
    }
  });

  const runsOver = async (ms: number) => {
    const before = at.length;
    await advance(ms);
    return at.length - before;
  };

  it("loads every slowMs while connected, and every quickMs again after a drop", async () => {
    await show();
    await ready();
    await advance(SLOW);
    let connected = 0;
    for (let i = 0; i < 4; i++) {
      await does(() => last().handlers.onBytes?.());
      connected += await runsOver(SLOW);
    }
    expect(connected).toBeGreaterThanOrEqual(3);
    expect(connected).toBeLessThanOrEqual(5);
    await drop();
    await advance(SLOW);
    const alone = await runsOver(QUICK * 10);
    expect(alone).toBeGreaterThanOrEqual(9);
    expect(alone).toBeLessThanOrEqual(11);
  });

  it("loads on a first ready that came late, because something may have changed meanwhile", async () => {
    await show({ quickMs: FAR, slowMs: FAR });
    await advance(1000);
    await ready();
    expect(at).toHaveLength(2);
  });

  it("loads when ready is heard after a drop", async () => {
    await show({ quickMs: FAR, slowMs: FAR });
    await ready();
    await drop();
    await advance(SLOW);
    expect(openNow()).toBe(1);
    const before = at.length;
    await ready();
    expect(at).toHaveLength(before + 1);
  });

  it("never loads while hidden, even with a run still owed from a burst, and loads when visible", async () => {
    await show();
    await ready();
    await advance(100);
    await does(() => {
      step();
      step();
    });
    const before = at.length;
    await hide(true);
    await advance(120_000);
    expect(at).toHaveLength(before);
    await hide(false);
    expect(at.length).toBe(before + 1);
    expect(openNow()).toBe(1);
  });

  it("does not poll a hidden page that has no connection", async () => {
    await show();
    await hide(true);
    await advance(60_000);
    expect(at).toHaveLength(1);
  });

  it("does not load again because it was drawn again, and hears with the newest rule", async () => {
    await show({ quickMs: FAR, slowMs: FAR });
    await ready();
    await show({ quickMs: FAR, slowMs: FAR, hears: (news) => news.kind === "sessions" });
    await show({ quickMs: FAR, slowMs: FAR, hears: (news) => news.kind === "sessions" });
    expect(at).toHaveLength(1);
    await advance(2000);
    await does(() => step());
    expect(at).toHaveLength(1);
    await does(() => sessions(["s1"]));
    expect(at).toHaveLength(2);
  });

  it.each([
    ["a run still owed from a burst", async () => {
      await ready();
      await advance(100);
      await does(() => {
        step();
        step();
      });
    }],
    ["a retry waiting", async () => {
      await ready();
      await drop();
    }],
    ["a connection up", ready],
  ])("leaves no timer or stream after unmount with %s", async (_name, before) => {
    await show();
    await before();
    unmount();
    await advance();
    const runs = at.length;
    const tried = conns.length;
    expect(openNow()).toBe(0);
    expect(vi.getTimerCount()).toBe(0);
    await hide(true);
    await hide(false);
    await advance(60_000);
    expect(at).toHaveLength(runs);
    expect(conns).toHaveLength(tried);
  });
});

describe("a job's sheet", () => {
  const job = (status: string) => ({
    id: "j-1",
    kind: "research",
    agent: "agy",
    model: "model-a",
    profile: "research_quick",
    title: "Compare note tools",
    status,
    requested_by: "console",
    parent_id: null,
    created_at: "2030-05-31T23:58:00Z",
    started_at: "2030-05-31T23:58:10Z",
    finished_at: status === "succeeded" ? "2030-06-01T00:00:00Z" : null,
    error: null,
    prompt: "Compare them.",
    params: {},
    result: null,
    meta: {},
    events: [],
    timeline: [],
    heartbeat_at: "2030-05-31T23:59:50Z",
    question: null,
  });

  const gets = () => vi.mocked(apiFetch).mock.calls.filter(([path]) => path === "/jobs/j-1").length;

  async function open(status: string) {
    vi.mocked(apiFetch).mockImplementation(async () => job(status));
    await does(() => root.render(createElement(JobSheet, { jobId: "j-1", onClose: () => {}, onChanged: () => {}, onOpenJob: () => {} })));
    await advance();
  }

  it("loads again for its own job's steps and activity, and ignores another's", async () => {
    await open("running");
    await ready();
    await advance(2000);
    const before = gets();
    await does(() => step("j-2"));
    await does(() => activity("j-2"));
    await does(() => activity());
    await does(() => sessions(["j-1"]));
    await advance(2000);
    expect(gets()).toBe(before);
    await does(() => step("j-1"));
    expect(gets()).toBe(before + 1);
    await advance(2000);
    await does(() => activity("j-1"));
    expect(gets()).toBe(before + 2);
  });

  it("asks every 3 seconds with no connection", async () => {
    await open("running");
    const before = gets();
    await advance(9000);
    expect(gets() - before).toBe(3);
  });

  it("asks far less often while connected", async () => {
    await open("running");
    await ready();
    await advance(SLOW);
    const before = gets();
    await advance(SLOW * 2);
    expect(gets() - before).toBeGreaterThanOrEqual(1);
    expect(gets() - before).toBeLessThanOrEqual(3);
  });

  it("does not ask again about a job that is over, whatever it hears", async () => {
    await open("succeeded");
    const before = gets();
    if (conns.length) {
      await ready();
      await does(() => step("j-1"));
      await does(() => activity("j-1"));
    }
    await advance(60_000);
    expect(gets()).toBe(before);
  });
});
