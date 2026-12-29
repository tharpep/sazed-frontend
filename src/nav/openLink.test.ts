// @vitest-environment happy-dom
import { beforeEach, describe, expect, it } from "vitest";

import { clearNoteRequest, useNoteRequest } from "@/features/notes/noteRequest";
import { useNavStore } from "@/store/navStore";
import { startHistorySync } from "./history";
import { followNoteLink } from "./openLink";

beforeEach(() => {
  clearNoteRequest();
  window.history.replaceState(null, "", "/");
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
