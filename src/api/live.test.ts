import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("./client", async (importOriginal) => ({
  ...(await importOriginal<typeof import("./client")>()),
  apiFetch: vi.fn(),
}));

import { apiFetch } from "./client";
import { getLive, type LivePayload } from "./live";

const PAYLOAD: LivePayload = {
  now: "2026-12-19T15:00:00+00:00",
  pulse_end: "2026-12-19T15:00:00+00:00",
  last_event_at: null,
  needs_you: [],
  running: [],
  paused_sessions: 2,
  recent: [],
  projects: [],
  maps: [],
  degraded: ["held"],
};

beforeEach(() => {
  vi.mocked(apiFetch).mockReset();
});
afterEach(() => vi.unstubAllEnvs());

describe("getLive", () => {
  it("asks for /board/live and returns the payload as it came", async () => {
    vi.mocked(apiFetch).mockResolvedValue(PAYLOAD);
    await expect(getLive()).resolves.toEqual(PAYLOAD);
    expect(apiFetch).toHaveBeenCalledTimes(1);
    expect(vi.mocked(apiFetch).mock.calls[0][0]).toBe("/board/live");
  });

  it("falls back to the fixture in a dev build when the fetch fails", async () => {
    vi.stubEnv("DEV", true);
    vi.mocked(apiFetch).mockRejectedValue(new Error("not deployed"));
    const live = await getLive();
    expect(Array.isArray(live.needs_you)).toBe(true);
    expect(live.running.length).toBeGreaterThan(0);
    expect(live.running[0].pulse).toHaveLength(12);
  });

  it("throws the fetch's error in a production build", async () => {
    vi.stubEnv("DEV", false);
    vi.mocked(apiFetch).mockRejectedValue(new Error("not deployed"));
    await expect(getLive()).rejects.toThrow("not deployed");
  });
});
