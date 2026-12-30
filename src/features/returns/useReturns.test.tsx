// @vitest-environment happy-dom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { ApiError, apiFetch, gatewayFetch } from "@/api/client";

import { useReturns, type ReturnsState } from "./useReturns";

vi.mock("@/api/client", async (original) => ({
  ...(await original<typeof import("@/api/client")>()),
  apiFetch: vi.fn(),
  gatewayFetch: vi.fn(),
}));

const BINS = { id: "b", title: "Bins", rhythm: { from: "weekday", weekday: 3 }, last_done: null, next: "2026-12-30", gaps: [], ticked_today: false, rev: 4 };
const SOUP = { path: "inbox/soup.md", folder: "inbox", title: "Soup", time: "2026-12-20T12:00:00Z", source: null, excerpt: "Soup", match: null, back_on: "2026-12-29" };

const DRAFT = { title: "Filter", rhythm: { from: "weekday", weekday: 1 } as const, last_done: null };

let root: Root;
let state: ReturnsState;

function Probe() {
  state = useReturns();
  return null;
}

const settle = () => act(async () => void (await vi.advanceTimersByTimeAsync(600)));
const does = async (what: () => Promise<boolean>) => {
  let ok = false;
  await act(async () => {
    ok = await what();
  });
  await settle();
  return ok;
};
const sent = (mock: typeof apiFetch) =>
  vi
    .mocked(mock)
    .mock.calls.filter(([, o]) => o?.body)
    .map(([path, o]) => [o!.method, path, JSON.parse(String(o!.body))]);

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  vi.useFakeTimers({ now: new Date(2026, 11, 29, 9, 0) });
  vi.mocked(apiFetch).mockReset().mockResolvedValue({ routines: [BINS] });
  vi.mocked(gatewayFetch).mockReset().mockResolvedValue({ notes: [SOUP], total: 1 });
  root = createRoot(document.createElement("div"));
});

afterEach(() => {
  act(() => root.unmount());
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

async function open() {
  act(() => root.render(<Probe />));
  await settle();
}

describe("useReturns", () => {
  it("asks for this device's day and only the notes with a date", async () => {
    await open();
    expect(vi.mocked(apiFetch).mock.calls[0][0]).toBe("/routines?day=2026-12-29");
    expect(vi.mocked(gatewayFetch).mock.calls[0][0]).toBe("/vault/notes?folder=inbox&folder=notes&limit=200&back=true");
    expect(state.returns).toMatchObject({ notes: [{ title: "Soup" }], routines: [{ key: "b", title: "Bins" }] });
  });

  it("shows the routines when the notes fail, and says the notes are missing", async () => {
    vi.mocked(gatewayFetch).mockRejectedValue(new TypeError("Failed to fetch"));
    await open();
    expect(state.returns?.routines).toHaveLength(1);
    expect([state.missing, state.failed, state.loadedAt]).toEqual([["notes"], true, null]);
  });

  it("keeps the last good copy through a failed refresh", async () => {
    await open();
    vi.mocked(apiFetch).mockRejectedValue(new TypeError("Failed to fetch"));
    await act(async () => void (await state.load()));
    expect(state.returns?.routines).toHaveLength(1);
    expect(state.missing).toEqual([]);
    expect(state.loadedAt).not.toBeNull();
  });

  it("clears a done note's date and puts the same date back on Undo", async () => {
    await open();
    vi.mocked(gatewayFetch).mockResolvedValue({});
    expect(await does(() => state.done(state.returns!.notes[0]))).toBe(true);
    expect(state.returns?.notes).toEqual([]);
    expect(await does(() => state.undo(state.acted[0]))).toBe(true);
    expect(state.returns?.notes[0].on).toBe("2026-12-29");
    expect(sent(gatewayFetch)).toEqual([
      ["POST", "/vault/mark", { path: "inbox/soup.md", back_on: "" }],
      ["POST", "/vault/mark", { path: "inbox/soup.md", back_on: "2026-12-29" }],
    ]);
  });

  it("taps a routine with what the screen showed, and undoes its own tap only", async () => {
    await open();
    await does(() => state.done(state.returns!.routines[0]));
    await does(() => state.undo(state.acted[0]));
    expect(sent(apiFetch)).toEqual([
      ["POST", "/routines/b/done", { day: "2026-12-29", rev: 4, next: "2026-12-30" }],
      ["POST", "/routines/b/undo", { day: "2026-12-29", rev: 5 }],
    ]);
  });

  it("says so and loads again when another screen was first", async () => {
    await open();
    vi.mocked(apiFetch).mockRejectedValueOnce(new ApiError("changed", 409)).mockResolvedValue({ routines: [{ ...BINS, next: "2027-01-06" }] });
    expect(await does(() => state.done(state.returns!.routines[0]))).toBe(false);
    expect(state.problem?.text).toBe("This changed somewhere else, so nothing was saved.");
    expect(state.returns?.routines[0].next).toBe("2027-01-06");
  });

  it("counts a tap as saved when its answer was lost but the routine shows it", async () => {
    await open();
    const ticked = { ...BINS, rev: 5, last_done: "2026-12-29", next: "2027-01-06", ticked_today: true };
    vi.mocked(apiFetch).mockRejectedValueOnce(new TypeError("Failed to fetch")).mockResolvedValue({ routines: [ticked] });
    expect(await does(() => state.done(state.returns!.routines[0]))).toBe(true);
    expect(state.problem).toBeNull();
    expect(state.acted[0]).toMatchObject({ text: "Done: Bins", rev: 5 });
  });

  it("does not take another screen's change for its own", async () => {
    await open();
    vi.mocked(apiFetch).mockRejectedValueOnce(new ApiError("changed", 409)).mockResolvedValue({ routines: [{ ...BINS, rev: 5, title: "Bins and paper" }] });
    expect(await does(() => state.done(state.returns!.routines[0]))).toBe(false);
    expect(state.problem?.text).toBe("This changed somewhere else, so nothing was saved.");
    expect(state.acted).toEqual([]);
  });

  it.each([
    ["skip", { next: "2026-12-31", rhythm: { from: "weekday", weekday: 4 } }, false],
    ["skip", { next: "2027-01-06" }, true],
    ["stop", null, true],
    ["untick", { ticked_today: false, rhythm: { from: "weekday", weekday: 4 } }, false],
    ["untick", { ticked_today: false, last_done: "2026-12-23" }, true],
  ] as const)("after a refused %s, reads %o as saved: %s", async (verb, now, saved) => {
    const shown = verb === "untick" ? { ...BINS, last_done: "2026-12-29", ticked_today: true } : BINS;
    vi.mocked(apiFetch).mockResolvedValue({ routines: [shown] });
    await open();
    vi.mocked(apiFetch)
      .mockRejectedValueOnce(new ApiError("changed", 409))
      .mockResolvedValue({ routines: now ? [{ ...shown, rev: 5, ...now }] : [] });
    expect(await does(() => state[verb](state.returns!.routines[0]))).toBe(saved);
  });

  it("says it may not have saved when nothing answers", async () => {
    await open();
    vi.mocked(apiFetch).mockRejectedValue(new TypeError("Failed to fetch"));
    expect(await does(() => state.done(state.returns!.routines[0]))).toBe(false);
    expect(state.problem?.text).toBe("No answer, so this may not have saved.");
  });

  it("does not call an answer to a bad form a change elsewhere", async () => {
    await open();
    vi.mocked(apiFetch).mockRejectedValueOnce(new ApiError("bad", 422));
    expect(await does(() => state.edit({ key: "b", rev: 4 }, DRAFT))).toBe(false);
    expect(state.problem?.text).toBe("That can't be saved as it is.");
  });

  it("holds a refresh asked for during a save until the save is in", async () => {
    await open();
    let answer = (_: unknown) => {};
    vi.mocked(apiFetch).mockImplementationOnce(() => new Promise((resolve) => (answer = resolve)));
    const reads = () => vi.mocked(apiFetch).mock.calls.filter(([path]) => path.startsWith("/routines?")).length;
    const before = reads();
    let saved: Promise<boolean>;
    act(() => void (saved = state.done(state.returns!.routines[0])));
    await act(async () => void (await state.load()));
    expect(reads()).toBe(before);
    await act(async () => {
      answer({ routines: [] });
      await saved;
    });
    await settle();
    expect(reads()).toBe(before + 1);
  });

  it("loads the notes after a routine saved before they had arrived", async () => {
    vi.mocked(gatewayFetch).mockImplementationOnce(() => new Promise(() => {}));
    act(() => root.render(<Probe />));
    let ok = false;
    await act(async () => {
      ok = await state.create(DRAFT);
    });
    expect(ok).toBe(true);
    await settle();
    expect(state.returns?.notes).toHaveLength(1);
    expect(state.loading).toEqual([]);
  });

  it("sends the same new routine again under one id, and another under its own", async () => {
    await open();
    vi.mocked(apiFetch).mockRejectedValueOnce(new TypeError("Failed to fetch"));
    expect(await does(() => state.create(DRAFT))).toBe(false);
    vi.mocked(apiFetch).mockRejectedValueOnce(new TypeError("Failed to fetch"));
    expect(await does(() => state.create(DRAFT))).toBe(false);
    expect(await does(() => state.create({ ...DRAFT, title: "Toothbrush" }))).toBe(true);
    const [first, second, other] = sent(apiFetch).map(([, path]) => path);
    expect(second).toBe(first);
    expect(other).not.toBe(first);
  });

  it("knows a new routine is in when only its answer was lost", async () => {
    await open();
    let id = "";
    vi.mocked(apiFetch).mockImplementation(async (path) => {
      if (path.startsWith("/routines?")) return { routines: [BINS, ...(id ? [{ ...BINS, ...DRAFT, id }] : [])] };
      id = path.split("/")[2];
      throw new TypeError("Failed to fetch");
    });
    expect(await does(() => state.create(DRAFT))).toBe(true);
    expect(state.returns?.routines.map((r) => r.title)).toEqual(["Bins", "Filter"]);
  });
});
