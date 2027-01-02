// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { News } from "./liveStream";

interface Conn {
  url: string;
  open: () => boolean;
  send: (type: string, data: string) => void;
  ready: () => void;
  refuse: () => void;
  fail: () => void;
  end: () => void;
}

const conns: Conn[] = [];

function serverFetch(url: string, init?: RequestInit): Promise<Response> {
  const signal = init!.signal!;
  const queue: (string | null)[] = [];
  let wake = () => {};
  let over = false;
  const put = (chunk: string | null) => {
    queue.push(chunk);
    wake();
  };
  const aborted = () => Object.assign(new Error("aborted"), { name: "AbortError" });
  const read = async () => {
    while (!queue.length && !signal.aborted) await new Promise<void>((resolve) => (wake = resolve));
    if (signal.aborted) throw aborted();
    const chunk = queue.shift()!;
    return chunk === null ? { done: true, value: undefined } : { done: false, value: new TextEncoder().encode(chunk) };
  };
  return new Promise((resolve, reject) => {
    const answer = (ok: boolean) =>
      resolve({
        ok,
        status: ok ? 200 : 503,
        body: { getReader: () => ({ read, cancel: async () => {}, releaseLock: () => {} }) },
      } as unknown as Response);
    signal.addEventListener("abort", () => {
      reject(aborted());
      wake();
    });
    const send = (type: string, data: string) => {
      answer(true);
      put(`event: ${type}\ndata: ${data}\n\n`);
    };
    conns.push({
      url: String(url),
      open: () => !over && !signal.aborted,
      send,
      ready: () => send("ready", "{}"),
      refuse: () => {
        over = true;
        answer(false);
      },
      fail: () => {
        over = true;
        reject(new TypeError("network down"));
      },
      end: () => {
        over = true;
        answer(true);
        put(null);
      },
    });
  });
}

const last = () => conns[conns.length - 1];
const openNow = () => conns.filter((c) => c.open()).length;
const advance = (ms = 0) => vi.advanceTimersByTimeAsync(ms);

async function act(fn: () => void) {
  fn();
  await advance();
}

function hide(hidden: boolean) {
  vi.spyOn(document, "hidden", "get").mockReturnValue(hidden);
  vi.spyOn(document, "visibilityState", "get").mockReturnValue(hidden ? "hidden" : "visible");
  document.dispatchEvent(new Event("visibilitychange"));
}

let stream: typeof import("./liveStream");
const leaves: (() => void)[] = [];

async function join() {
  const heard: News[] = [];
  const leave = stream.listen((news) => heard.push(news));
  leaves.push(leave);
  await advance();
  return { heard, leave };
}

beforeEach(async () => {
  vi.useFakeTimers();
  vi.resetModules();
  conns.length = 0;
  vi.stubGlobal("fetch", vi.fn(serverFetch));
  stream = await import("./liveStream");
});

afterEach(async () => {
  leaves.splice(0).forEach((leave) => leave());
  await advance();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

const EVENT = { id: 7, at: "2030-06-01T00:00:00Z", kind: "job", title: "Sorted the list", status: "ok", trace: null, refs: { job: "j-1" }, duration_ms: null };

describe("one stream for the page", () => {
  it("opens with the first listener and shares it with the second", async () => {
    expect(conns).toHaveLength(0);
    const a = await join();
    expect(conns).toHaveLength(1);
    expect(last().url).toContain("/activity/stream");
    const b = await join();
    expect(conns).toHaveLength(1);
    await act(() => last().ready());
    await act(() => last().send("session", '{"session_ids":["s1","s2"]}'));
    await act(() => last().send("step", '{"job":"j-1","at":"2030-06-01T00:00:00Z","event":{}}'));
    await act(() => last().send("activity", JSON.stringify(EVENT)));
    const all = [{ kind: "ready" }, { kind: "sessions", ids: ["s1", "s2"] }, { kind: "step", job: "j-1" }, { kind: "activity", event: EVENT }];
    expect(a.heard).toEqual(all);
    expect(b.heard).toEqual(all);
  });

  it("stays open while one listener is left, and closes with the last", async () => {
    const a = await join();
    const b = await join();
    await act(() => last().ready());
    a.leave();
    await act(() => last().send("session", '{"session_ids":["s1"]}'));
    expect(openNow()).toBe(1);
    expect(a.heard).toEqual([{ kind: "ready" }]);
    expect(b.heard).toHaveLength(2);
    b.leave();
    await advance(60_000);
    expect(openNow()).toBe(0);
    expect(conns).toHaveLength(1);
    expect(stream.isConnected()).toBe(false);
  });

  it("does not let a listener that left twice take the connection from another", async () => {
    const a = await join();
    await join();
    a.leave();
    a.leave();
    await advance();
    expect(openNow()).toBe(1);
  });

  it("opens again for a listener that comes after the last one left", async () => {
    (await join()).leave();
    const again = await join();
    expect(openNow()).toBe(1);
    await act(() => last().ready());
    expect(again.heard).toEqual([{ kind: "ready" }]);
  });

  it("is connected only between ready and the drop", async () => {
    await join();
    expect(stream.isConnected()).toBe(false);
    await act(() => last().ready());
    expect(stream.isConnected()).toBe(true);
    await act(() => last().end());
    expect(stream.isConnected()).toBe(false);
    await advance(1000);
    expect(stream.isConnected()).toBe(false);
    await act(() => last().ready());
    expect(stream.isConnected()).toBe(true);
  });
});

describe("a page that is hidden", () => {
  it("closes the connection and opens one again when visible", async () => {
    const a = await join();
    await act(() => last().ready());
    await act(() => hide(true));
    expect(openNow()).toBe(0);
    expect(stream.isConnected()).toBe(false);
    await advance(60_000);
    expect(conns).toHaveLength(1);
    await act(() => hide(false));
    expect(conns).toHaveLength(2);
    expect(openNow()).toBe(1);
    await act(() => last().ready());
    expect(a.heard).toEqual([{ kind: "ready" }, { kind: "ready" }]);
  });

  it("does not open a second connection for a visible page told it is visible", async () => {
    await join();
    await act(() => last().ready());
    await act(() => hide(false));
    await advance(30_000);
    expect(openNow()).toBe(1);
  });

  it("drops a waiting retry, and leaves one connection once visible", async () => {
    await join();
    await act(() => last().refuse());
    await act(() => hide(true));
    await advance(60_000);
    expect(conns).toHaveLength(1);
    await act(() => hide(false));
    expect(conns).toHaveLength(2);
    await advance(30_000);
    expect(openNow()).toBe(1);
    expect(conns).toHaveLength(2);
  });

  it("opens nothing for a listener that joins while hidden until the page shows", async () => {
    hide(true);
    await join();
    await advance(60_000);
    expect(conns).toHaveLength(0);
    await act(() => hide(false));
    expect(openNow()).toBe(1);
  });

  it("opens nothing when visible again if the last listener left meanwhile", async () => {
    const a = await join();
    await act(() => hide(true));
    a.leave();
    await act(() => hide(false));
    await advance(60_000);
    expect(openNow()).toBe(0);
    expect(conns).toHaveLength(1);
  });
});

describe("a connection that drops", () => {
  it.each(["refuse", "fail", "end"] as const)("is tried again after 1, 2, 4, 8, then 15 seconds (%s)", async (how) => {
    await join();
    for (const wait of [1000, 2000, 4000, 8000, 15_000, 15_000]) {
      const tried = conns.length;
      await act(() => last()[how]());
      await advance(wait - 1);
      expect(conns).toHaveLength(tried);
      await advance(1);
      expect(conns).toHaveLength(tried + 1);
    }
  });

  it("keeps backing off from a server that says ready and drops at once", async () => {
    await join();
    for (const wait of [1000, 2000, 4000]) {
      const tried = conns.length;
      await act(() => last().ready());
      await act(() => last().end());
      await advance(wait - 1);
      expect(conns).toHaveLength(tried);
      await advance(1);
      expect(conns).toHaveLength(tried + 1);
    }
  });

  it("gives up on a connection that went silent, and not on one that still sends", async () => {
    await join();
    await act(() => last().ready());
    for (let i = 0; i < 5; i++) {
      await advance(20_000);
      await act(() => last().send("ping", "{}"));
    }
    expect(conns).toHaveLength(1);
    await advance(49_000);
    expect(stream.isConnected()).toBe(true);
    await advance(1000);
    expect(stream.isConnected()).toBe(false);
    await advance(1000);
    expect(conns).toHaveLength(2);
    expect(openNow()).toBe(1);
  });

  it("gives up on a connection that never answers", async () => {
    await join();
    await advance(51_000);
    expect(conns).toHaveLength(2);
    expect(openNow()).toBe(1);
  });

  it("starts from 1 second again after a connection that lasted", async () => {
    await join();
    await act(() => last().refuse());
    await advance(1000);
    await act(() => last().refuse());
    await advance(2000);
    await act(() => last().ready());
    await advance(10_000);
    await act(() => last().end());
    expect(conns).toHaveLength(3);
    await advance(999);
    expect(conns).toHaveLength(3);
    await advance(1);
    expect(conns).toHaveLength(4);
  });

  it("is not tried again once nobody listens", async () => {
    const a = await join();
    await act(() => last().refuse());
    a.leave();
    await advance(60_000);
    expect(conns).toHaveLength(1);
    expect(vi.getTimerCount()).toBe(0);
  });
});

describe("session messages", () => {
  it("skips a malformed one and reads the next on the same connection", async () => {
    const a = await join();
    await act(() => last().ready());
    for (const data of ["{not json", "{}", '{"session_ids":"s1"}', "null"]) await act(() => last().send("session", data));
    await act(() => last().send("session", '{"session_ids":["s9"]}'));
    expect(a.heard).toEqual([{ kind: "ready" }, { kind: "sessions", ids: ["s9"] }]);
    expect(conns).toHaveLength(1);
    expect(openNow()).toBe(1);
  });

  const handlers = () => ({ onReady: vi.fn(), onEvent: vi.fn(), onStep: vi.fn() });

  it("reaches onSessions from streamActivity", async () => {
    const { streamActivity } = await import("@/api/activity");
    const onSessions = vi.fn();
    const done = streamActivity(undefined, { ...handlers(), onSessions }, new AbortController().signal);
    await advance();
    await act(() => last().send("session", '{"session_ids":["s1"]}'));
    await act(() => last().end());
    await done;
    expect(onSessions.mock.calls).toEqual([[["s1"]]]);
  });

  it("is passed over by a reader with no onSessions", async () => {
    const { streamActivity } = await import("@/api/activity");
    const given = handlers();
    const done = streamActivity(undefined, given, new AbortController().signal);
    await advance();
    await act(() => last().send("session", '{"session_ids":["s1"]}'));
    await act(() => last().send("activity", JSON.stringify(EVENT)));
    await act(() => last().end());
    await done;
    expect(given.onEvent.mock.calls).toEqual([[EVENT]]);
  });
});
