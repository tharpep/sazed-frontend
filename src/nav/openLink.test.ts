// @vitest-environment happy-dom
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/api/lists", () => ({ getLists: vi.fn(async () => ({ lists: [{ id: "0a1b2c3d4e5f" }], asks: [], reading: [] })) }));

import { clearNoteRequest, useNoteRequest } from "@/features/notes/noteRequest";
import { useNavStore } from "@/store/navStore";
import { parseOpenLink } from "./deepLinks";
import { startHistorySync } from "./history";
import { followNoteLink, followOpenLink } from "./openLink";

beforeEach(() => {
  clearNoteRequest();
  window.history.replaceState(null, "", "/");
});

describe("followOpenLink with a list", () => {
  beforeEach(() => {
    useNavStore.getState().clearItems();
    useNavStore.getState().go("home");
  });

  it("opens a list that exists", async () => {
    expect(await followOpenLink(parseOpenLink("?open=list:0a1b2c3d4e5f")!)).toBe(true);
    const { hub, view, open } = useNavStore.getState();
    expect([hub, view.library, open["library:lists"]]).toEqual(["library", "lists", { kind: "list", id: "0a1b2c3d4e5f" }]);
  });

  it("stays on Home for a list that does not exist", async () => {
    expect(await followOpenLink(parseOpenLink("?open=list:ffffffffffff")!)).toBe(false);
    expect(useNavStore.getState().hub).toBe("home");
    expect(useNavStore.getState().open["library:lists"]).toBeUndefined();
  });
});

describe("followNoteLink", () => {
  it("asks Notes for the note with Home beneath it", async () => {
    useNavStore.getState().go("home");
    followNoteLink("inbox/a.md");
    const entries = window.history.length;
    const stop = startHistorySync();
    await Promise.resolve();
    stop();
    const { hub, view } = useNavStore.getState();
    expect([hub, view.library, useNoteRequest.getState().path]).toEqual(["library", "notes", "inbox/a.md"]);
    expect(window.history.length).toBe(entries + 1);
    expect(window.history.state.sazed.below.hub).toBe("home");
  });
});
