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
    expect(await does(() => state.undo("note:inbox/soup.md"))).toBe(true);
    expect(state.returns?.notes[0].on).toBe("2026-12-29");
    expect(sent(gatewayFetch)).toEqual([
      ["POST", "/vault/mark", { path: "inbox/soup.md", back_on: "" }],
      ["POST", "/vault/mark", { path: "inbox/soup.md", back_on: "2026-12-29" }],
    ]);
  });

  it("taps a routine with what the screen showed, and undoes its own tap only", async () => {
    await open();
    await does(() => state.done(state.returns!.routines[0]));
    await does(() => state.undo("b"));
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

  it("sends a new routine again under the same id until it is saved", async () => {
    await open();
    const draft = { title: "Filter", rhythm: { from: "weekday", weekday: 1 } as const, last_done: null };
    vi.mocked(apiFetch).mockRejectedValueOnce(new TypeError("Failed to fetch"));
    expect(await does(() => state.save(null, draft))).toBe(false);
    expect(await does(() => state.save(null, draft))).toBe(true);
    expect(await does(() => state.save(null, draft))).toBe(true);
    const paths = sent(apiFetch).map(([, path]) => path);
    expect(paths[0]).toBe(paths[1]);
    expect(paths[2]).not.toBe(paths[1]);
  });
});
