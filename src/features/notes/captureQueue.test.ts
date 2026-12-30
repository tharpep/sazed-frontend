// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { ApiError } from "@/api/client";

const captureNote = vi.fn();
const fileNote = vi.fn();
const uploadAttachment = vi.fn();
vi.mock("@/api/notes", () => ({
  captureNote: (text: string, id?: string, backOn?: string) => captureNote(...[text, id, backOn].filter((v) => v !== undefined)),
  fileNote: (path: string) => fileNote(path),
  uploadAttachment: (id: string, n: number, data: string) => uploadAttachment(id, n, data),
}));

function memoryStore() {
  const blobs = new Map<string, Blob>();
  return {
    blobs,
    put: async (id: string, images: Blob[]) => images.forEach((b, i) => blobs.set(`${id}:${i + 1}`, b)),
    get: async (id: string, n: number) => blobs.get(`${id}:${n}`),
    remove: async (id: string, count: number) => {
      for (let n = 1; n <= count; n++) blobs.delete(`${id}:${n}`);
    },
  };
}

let images = memoryStore();

async function freshQueue() {
  vi.resetModules();
  const q = await import("./captureQueue");
  q.setImageStore(images);
  return q;
}

const settle = () => new Promise<void>((resolve) => setTimeout(resolve, 0));

beforeEach(() => {
  localStorage.clear();
  images = memoryStore();
  fileNote.mockResolvedValue({});
});

afterEach(() => {
  captureNote.mockReset();
  fileNote.mockReset();
  uploadAttachment.mockReset();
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

  it("keeps the day a note comes back on until it is sent, and sends it", async () => {
    captureNote.mockRejectedValueOnce(new TypeError("Failed to fetch"));
    const q = await freshQueue();
    const pending = q.addCapture("try the soup", [], "2027-01-02");
    await q.flushCaptures();
    expect(JSON.parse(localStorage.getItem(q.QUEUE_KEY)!)[0].back_on).toBe("2027-01-02");

    captureNote.mockResolvedValueOnce({ path: "inbox/s.md" });
    await q.flushCaptures();
    expect(captureNote).toHaveBeenLastCalledWith("try the soup", pending.id, "2027-01-02");
  });

  it("says a link was saved before, and files nothing", async () => {
    captureNote.mockResolvedValue({ path: "notes/a.md", captured: "2026-12-02T12:00:00Z", repeat: true, topic: "Games list" });
    const q = await freshQueue();
    const { act, createElement } = await import("react");
    const { createRoot } = await import("react-dom/client");
    vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
    let seen: ReturnType<typeof q.useCaptureQueue> | null = null;
    const root = createRoot(document.createElement("div"));
    act(() =>
      root.render(
        createElement(() => {
          seen = q.useCaptureQueue();
          return null;
        })
      )
    );
    await act(async () => {
      q.addCapture("https://a.example/");
      q.addCapture("https://a.example/?utm_source=x");
      await q.flushCaptures();
    });
    const repeat = { path: "notes/a.md", captured: "2026-12-02T12:00:00Z", topic: "Games list" };
    expect(seen).toMatchObject({ items: [], repeats: [repeat, repeat] });
    expect(fileNote).not.toHaveBeenCalled();
    act(() => q.dismissRepeat());
    expect(seen).toMatchObject({ repeats: [repeat] });
    act(() => root.unmount());
    vi.unstubAllGlobals();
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

  it("uploads each image, then sends the capture with one image line per image, then forgets the images", async () => {
    uploadAttachment.mockImplementation(async (id: string, n: number) => ({ path: `attachments/2026-12/${id}-${n}.webp` }));
    captureNote.mockResolvedValue({ path: "inbox/g.md" });
    const q = await freshQueue();

    const pending = q.addCapture("dock order", [new Blob(["a"]), new Blob(["b"])]);
    expect(pending.images).toBe(2);
    await settle();
    await q.flushCaptures();

    expect(uploadAttachment.mock.calls.map((c) => [c[0], c[1], c[2]])).toEqual([
      [pending.id, 1, "YQ=="],
      [pending.id, 2, "Yg=="],
    ]);
    expect(captureNote).toHaveBeenCalledWith(
      `dock order\n\n![](/attachments/2026-12/${pending.id}-1.webp)\n![](/attachments/2026-12/${pending.id}-2.webp)`,
      pending.id
    );
    expect(images.blobs.size).toBe(0);
    expect(JSON.parse(localStorage.getItem(q.QUEUE_KEY)!)).toEqual([]);
  });

  it("sends an image with no text as image lines alone", async () => {
    uploadAttachment.mockResolvedValue({ path: "attachments/2026-12/x-1.webp" });
    captureNote.mockResolvedValue({ path: "inbox/h.md" });
    const q = await freshQueue();
    const pending = q.addCapture("", [new Blob(["a"])]);
    await settle();
    await q.flushCaptures();
    expect(captureNote).toHaveBeenCalledWith("![](/attachments/2026-12/x-1.webp)", pending.id);
  });

  it("keeps the images when a send fails, and resends them under the same id and number", async () => {
    uploadAttachment.mockRejectedValueOnce(new TypeError("Failed to fetch"));
    uploadAttachment.mockResolvedValue({ path: "attachments/2026-12/y-1.webp" });
    captureNote.mockResolvedValue({ path: "inbox/i.md" });
    const q = await freshQueue();
    const pending = q.addCapture("receipt", [new Blob(["a"])]);
    await settle();
    expect(JSON.parse(localStorage.getItem(q.QUEUE_KEY)!)[0].problem).toBe("no connection");
    expect(images.blobs.size).toBe(1);

    await q.flushCaptures();
    expect(uploadAttachment).toHaveBeenLastCalledWith(pending.id, 1, "YQ==");
    expect(JSON.parse(localStorage.getItem(q.QUEUE_KEY)!)).toEqual([]);
  });

  it("flags a capture whose image went missing instead of sending a dead link", async () => {
    localStorage.setItem(
      "sazed-capture-queue",
      JSON.stringify([{ id: "a1b2c3d4-gone", text: "photo", at: "2026-12-01T09:00:00Z", problem: null, images: 1 }])
    );
    const q = await freshQueue();
    await q.flushCaptures();
    expect(captureNote).not.toHaveBeenCalled();
    expect(uploadAttachment).not.toHaveBeenCalled();
    expect(JSON.parse(localStorage.getItem(q.QUEUE_KEY)!)[0].problem).toBe("an image went missing from this browser");
  });

  it("flags a capture whose image the server refused instead of retrying it", async () => {
    const q = await freshQueue();
    const { ApiError: FreshApiError } = await import("@/api/client");
    uploadAttachment.mockRejectedValue(new FreshApiError('{"detail":"image is over 5 MB"}', 400));
    q.addCapture("huge", [new Blob(["a"])]);
    await settle();
    await q.flushCaptures();
    expect(captureNote).not.toHaveBeenCalled();
    expect(JSON.parse(localStorage.getItem(q.QUEUE_KEY)!)[0].problem).toBe(q.REFUSED_IMAGE);
  });

  it("drops a discarded capture's images", async () => {
    uploadAttachment.mockRejectedValue(new TypeError("Failed to fetch"));
    const q = await freshQueue();
    const pending = q.addCapture("never mind", [new Blob(["a"]), new Blob(["b"])]);
    await settle();
    await q.flushCaptures();
    q.discardCapture(pending.id);
    await settle();
    expect(images.blobs.size).toBe(0);
  });
});
