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
  open: [],
  computers: [{ name: "PC", heard_at: "2026-12-19T14:59:57+00:00" }],
  recent: [],
  projects: [],
  maps: [],
  degraded: ["held"],
};

beforeEach(() => {
  vi.mocked(apiFetch).mockReset();
});
afterEach(() => vi.restoreAllMocks());

describe("getLive", () => {
  it("asks for /board/live and returns the payload as it came", async () => {
    vi.mocked(apiFetch).mockResolvedValue(PAYLOAD);
    await expect(getLive()).resolves.toEqual(PAYLOAD);
    expect(apiFetch).toHaveBeenCalledTimes(1);
    expect(vi.mocked(apiFetch).mock.calls[0][0]).toBe("/board/live");
  });

  it("gives up on a request that hangs", async () => {
    const signal = AbortSignal.abort();
    vi.spyOn(AbortSignal, "timeout").mockReturnValue(signal);
    vi.mocked(apiFetch).mockResolvedValue(PAYLOAD);
    await getLive();
    expect(vi.mocked(apiFetch).mock.calls[0][1]?.signal).toBe(signal);
  });

  it("throws the fetch's error", async () => {
    vi.mocked(apiFetch).mockRejectedValue(new Error("not deployed"));
    await expect(getLive()).rejects.toThrow("not deployed");
  });
});
