// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { ApiError } from "@/api/client";

const captureNote = vi.fn();
const fileNote = vi.fn();
vi.mock("@/api/notes", () => ({
  captureNote: (text: string, id?: string) => captureNote(text, id),
  fileNote: (path: string) => fileNote(path),
}));

async function freshQueue() {
  vi.resetModules();
  return import("./captureQueue");
}

const settle = () => new Promise<void>((resolve) => setTimeout(resolve, 0));

beforeEach(() => {
  localStorage.clear();
  fileNote.mockResolvedValue({});
});

afterEach(() => {
  captureNote.mockReset();
  fileNote.mockReset();
});

describe("captureQueue", () => {
  it("stores a capture before sending, sends it with its id, then files it and forgets it", async () => {
    let release: (value: { path: string }) => void = () => undefined;
    captureNote.mockReturnValue(new Promise((resolve) => (release = resolve)));
    const q = await freshQueue();

    const pending = q.addCapture("buy milk");
    expect(JSON.parse(localStorage.getItem(q.QUEUE_KEY)!)).toEqual([pending]);
    expect(captureNote).toHaveBeenCalledWith("buy milk", pending.id);

    release({ path: "inbox/a.md" });
    await q.flushCaptures();
    await settle();
    expect(fileNote).toHaveBeenCalledWith("inbox/a.md");
    expect(JSON.parse(localStorage.getItem(q.QUEUE_KEY)!)).toEqual([]);
  });

  it("keeps a capture that failed, with the reason, and resends it with the same id", async () => {
    captureNote.mockRejectedValueOnce(new TypeError("Failed to fetch"));
    const q = await freshQueue();

    const pending = q.addCapture("call the gutter guy");
    await q.flushCaptures();
    const kept = JSON.parse(localStorage.getItem(q.QUEUE_KEY)!);
    expect(kept).toEqual([{ ...pending, problem: "no connection" }]);

    captureNote.mockResolvedValueOnce({ path: "inbox/b.md" });
    await q.flushCaptures();
    expect(captureNote).toHaveBeenLastCalledWith("call the gutter guy", pending.id);
    expect(JSON.parse(localStorage.getItem(q.QUEUE_KEY)!)).toEqual([]);
  });

  it("shows the service's reason for a refused capture", async () => {
    captureNote.mockRejectedValueOnce(new ApiError(JSON.stringify({ detail: "Notes service is down" }), 502));
    const q = await freshQueue();
    q.addCapture("x");
    await q.flushCaptures();
    expect(JSON.parse(localStorage.getItem(q.QUEUE_KEY)!)[0].problem).toBe("Notes service is down");
  });

  it("sends a capture left from an earlier visit when the queue starts", async () => {
    localStorage.setItem(
      "sazed-capture-queue",
      JSON.stringify([{ id: "a1b2c3d4-left", text: "left behind", at: "2026-12-01T09:00:00Z", problem: null }])
    );
    captureNote.mockResolvedValue({ path: "inbox/c.md" });
    const q = await freshQueue();
    const stop = q.startCaptureQueue();
    await q.flushCaptures();
    stop();
    expect(captureNote).toHaveBeenCalledWith("left behind", "a1b2c3d4-left");
    expect(JSON.parse(localStorage.getItem(q.QUEUE_KEY)!)).toEqual([]);
  });

  it("sends a capture added while another is still sending", async () => {
    let release: (value: { path: string }) => void = () => undefined;
    captureNote.mockReturnValueOnce(new Promise((resolve) => (release = resolve)));
    captureNote.mockResolvedValueOnce({ path: "inbox/f.md" });
    const q = await freshQueue();
    q.addCapture("first");
    q.addCapture("second");
    release({ path: "inbox/e.md" });
    await q.flushCaptures();
    expect(captureNote.mock.calls.map((c) => c[0])).toEqual(["first", "second"]);
    expect(JSON.parse(localStorage.getItem(q.QUEUE_KEY)!)).toEqual([]);
  });

  it("never sends one capture twice when flushes overlap", async () => {
    captureNote.mockResolvedValue({ path: "inbox/d.md" });
    const q = await freshQueue();
    q.addCapture("once");
    void q.flushCaptures();
    void q.flushCaptures();
    await q.flushCaptures();
    expect(captureNote).toHaveBeenCalledTimes(1);
  });

  it("drops a discarded capture", async () => {
    captureNote.mockRejectedValue(new TypeError("Failed to fetch"));
    const q = await freshQueue();
    const pending = q.addCapture("never mind");
    await q.flushCaptures();
    q.discardCapture(pending.id);
    expect(JSON.parse(localStorage.getItem(q.QUEUE_KEY)!)).toEqual([]);
  });

  it("ignores a stored queue it can't read", async () => {
    localStorage.setItem("sazed-capture-queue", "{not json");
    const q = await freshQueue();
    expect(q.addCapture("fresh").text).toBe("fresh");
    expect(JSON.parse(localStorage.getItem(q.QUEUE_KEY)!)).toHaveLength(1);
  });
});
