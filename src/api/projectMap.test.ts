import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("./client", async (importOriginal) => ({
  ...(await importOriginal<typeof import("./client")>()),
  apiFetch: vi.fn(),
}));

import { apiFetch } from "./client";
import { getProjectMap } from "./projectMap";

beforeEach(() => vi.mocked(apiFetch).mockReset());

describe("getProjectMap", () => {
  it("reads the project's map route and hands back what it answers", async () => {
    const answer = { slug: "trail-map", map: null };
    vi.mocked(apiFetch).mockResolvedValue(answer);

    await expect(getProjectMap("trail-map")).resolves.toEqual(answer);
    expect(vi.mocked(apiFetch).mock.calls[0][0]).toMatch(/^\/?board\/projects\/trail-map\/map$/);
  });
});
