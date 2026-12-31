import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const api = vi.hoisted(() => ({ view: vi.fn(), merge: vi.fn(), post: vi.fn(), patch: vi.fn() }));

vi.mock("@/api/merging", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/api/merging")>()),
  getMergeView: api.view,
  mergeCard: api.merge,
}));
vi.mock("@/api/comments", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/api/comments")>()),
  postComment: api.post,
  patchComment: api.patch,
}));

import type { NewComment } from "@/api/comments";
import type { MergeView } from "@/api/merging";

import { HEAD, mergeView, NEWER } from "./mergeFixtures";

const ID = "item:card-1";

async function reload() {
  vi.resetModules();
  const hook = await import("./useMerging");
  const { phaseOf } = await import("./flow");
  return { ...hook, phase: (id = ID) => phaseOf(hook.useFlows.getState().flows[id]) };
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(0);
  for (const fn of Object.values(api)) fn.mockReset();
  api.view.mockResolvedValue(mergeView());
});
afterEach(() => vi.useRealTimers());

describe("a press whose answer was lost", () => {
  it("keeps looking for 20 s after the press, though the pull request reads open", async () => {
    const m = await reload();
    await m.readMerge(ID);
    m.send(ID, { type: "ask" });
    let lose: (err: Error) => void = () => undefined;
    api.merge.mockReturnValue(new Promise((_, reject) => (lose = reject)));
    const pressed = m.pressMerge(ID, HEAD);
    await vi.advanceTimersByTimeAsync(3_000);
    lose(new TypeError("Failed to fetch"));
    await pressed;

    const readAt = async (ms: number) => {
      vi.setSystemTime(ms);
      await m.readMerge(ID);
      return m.phase();
    };
    expect(await readAt(5_000)).toBe("looking");
    expect(await readAt(19_000)).toBe("looking");
    expect(await readAt(21_000)).toBe("offline");
  });
});

describe("the note to Claude", () => {
  async function leave(view: MergeView) {
    const m = await reload();
    api.view.mockResolvedValue(view);
    await m.readMerge(view.card_id);
    m.send(view.card_id, { type: "askNote" });
    await m.leaveNote(view.card_id);
    return { m, id: (api.post.mock.lastCall?.[1] as NewComment).id };
  }

  it("has one id for a card and commit, after a reload too", async () => {
    api.post.mockResolvedValue({});
    const first = (await leave(mergeView())).id;
    expect(first).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i);
    expect((await leave(mergeView())).id).toBe(first);
    expect((await leave(mergeView({ head_sha: NEWER }))).id).not.toBe(first);
    expect((await leave(mergeView({ card_id: "item:card-2" }))).id).not.toBe(first);
  });

  it("makes way when something else stands in the way of the same commit", async () => {
    api.post.mockResolvedValue({});
    const failing = mergeView({ can_merge: false, blocked: "failing", checks: { state: "failing", passed: 5, total: 6, failed: ["build"] } });
    const { m, id } = await leave(failing);
    expect(m.phase()).toBe("noted");

    api.view.mockResolvedValue(mergeView());
    await m.readMerge(ID);
    expect(m.phase()).toBe("ready");

    const refused = mergeView({ refused: "Not up to date" });
    api.view.mockResolvedValue(refused);
    await m.readMerge(ID);
    expect(m.phase()).toBe("refused");
    m.send(ID, { type: "askNote" });
    await m.leaveNote(ID);
    expect(m.phase()).toBe("noted");
    expect((api.post.mock.lastCall?.[1] as NewComment).id).not.toBe(id);
  });

  it("is no longer asked for once what stood in the way is gone", async () => {
    const m = await reload();
    api.view.mockResolvedValue(mergeView({ can_merge: false, blocked: "conflict" }));
    await m.readMerge(ID);
    m.send(ID, { type: "askNote" });
    await m.readMerge(ID);
    expect(m.phase()).toBe("noteAsked");
    api.view.mockResolvedValue(mergeView());
    await m.readMerge(ID);
    expect(m.phase()).toBe("ready");
  });

  it("takes back the note it left, though the card changed while it was sent", async () => {
    api.post.mockImplementation(async () => {
      api.view.mockResolvedValue(mergeView());
      await m.readMerge(ID);
      return {};
    });
    const m = await reload();
    api.view.mockResolvedValue(mergeView({ can_merge: false, blocked: "conflict" }));
    await m.readMerge(ID);
    m.send(ID, { type: "askNote" });
    await m.leaveNote(ID);
    expect(m.phase()).toBe("ready");
    api.patch.mockResolvedValue({});
    await m.takeNoteBack(ID);
    expect(api.patch).toHaveBeenCalledWith((api.post.mock.lastCall?.[1] as NewComment).id, { closed: true });
  });

  it("is open when left again after Undo", async () => {
    const stored = new Map<string, { closed: boolean }>();
    api.post.mockImplementation(async (_slug: string, note: NewComment) => {
      if (!stored.has(note.id)) stored.set(note.id, { ...note, closed: false });
      return { ...stored.get(note.id) };
    });
    api.patch.mockImplementation(async (id: string, patch: { closed: boolean }) => Object.assign(stored.get(id)!, patch));

    const { m } = await leave(mergeView());
    await m.takeNoteBack(ID);
    m.send(ID, { type: "askNote" });
    await m.leaveNote(ID);

    expect(m.phase()).toBe("noted");
    expect(stored.get((api.post.mock.lastCall?.[1] as NewComment).id)?.closed).toBe(false);
  });
});
