import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("./client", async (importOriginal) => ({
  ...(await importOriginal<typeof import("./client")>()),
  apiFetch: vi.fn(),
}));

import { HEAD, mergeView, undoFirstView } from "@/features/merging/mergeFixtures";

import { ApiError, apiFetch } from "./client";
import { getMergeView, mergeCard, refusalOf, undoMerge } from "./merging";

beforeEach(() => {
  vi.mocked(apiFetch).mockReset();
});
afterEach(() => vi.useRealTimers());

const view = mergeView();
const answered = (status: number, detail: unknown) => new ApiError(JSON.stringify({ detail }), status);

describe("refusalOf", () => {
  it.each([
    ["changed", answered(409, { code: "changed", view }), { code: "changed", view }],
    ["blocked", answered(409, { code: "blocked", reason: "failing", view }), { code: "blocked", reason: "failing", view }],
    ["refused", answered(409, { code: "refused", reason: "Not up to date", view }), { code: "refused", reason: "Not up to date", view }],
    ["not_merged", answered(502, { code: "not_merged" }), { code: "not_merged" }],
    ["unknown", answered(502, { code: "unknown" }), { code: "unknown" }],
    ["a proxy's error page", new ApiError("<html>Bad gateway</html>", 502), null],
    ["a plain error", answered(500, "Internal Server Error"), null],
    ["no connection", new TypeError("Failed to fetch"), null],
  ])("reads %s", (_name, err, refusal) => {
    expect(refusalOf(err)).toEqual(refusal);
  });
});

describe("mergeCard", () => {
  it("sends the head it was given, and gives up after 60 s as a press with no answer", async () => {
    vi.useFakeTimers();
    vi.mocked(apiFetch).mockReturnValue(new Promise(() => undefined));
    let ended: unknown = "not yet";
    mergeCard("item:card-1", HEAD).then(
      (got) => (ended = got),
      (err: unknown) => (ended = err),
    );
    const [path, init] = vi.mocked(apiFetch).mock.calls[0];
    expect([path, init?.method, JSON.parse(String(init?.body))]).toEqual(["/board/item%3Acard-1/merge", "POST", { head_sha: HEAD }]);

    await vi.advanceTimersByTimeAsync(59_999);
    expect(ended).toBe("not yet");
    await vi.advanceTimersByTimeAsync(1);
    expect(ended).toBeInstanceOf(Error);
    expect(refusalOf(ended)).toBeNull();
    expect(init?.signal?.aborted).toBe(true);
  });

  it("takes the undo's first view with its nulls", async () => {
    const first = undoFirstView();
    vi.mocked(apiFetch).mockResolvedValue(first);
    await expect(undoMerge("item:card-1")).resolves.toEqual(first);
    await expect(getMergeView("item:card-3")).resolves.toEqual(first);
  });

  it("does not take an answer without a pull request for a merge", async () => {
    vi.mocked(apiFetch).mockResolvedValue({});
    await expect(mergeCard("item:card-1", HEAD)).rejects.toThrow();
  });
});
