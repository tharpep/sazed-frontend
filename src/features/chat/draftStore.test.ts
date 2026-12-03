import { beforeEach, describe, expect, it } from "vitest";

import { appendToDraft, NEW_CHAT_DRAFT, useDraftStore } from "./draftStore";

describe("appendToDraft", () => {
  beforeEach(() => useDraftStore.setState({ drafts: {} }));

  it("starts an empty draft with the text", () => {
    appendToDraft(NEW_CHAT_DRAFT, "notes");
    expect(useDraftStore.getState().drafts[NEW_CHAT_DRAFT]).toBe("notes");
  });

  it("adds the text under what is already typed", () => {
    useDraftStore.getState().setDraft(NEW_CHAT_DRAFT, "my question  \n");
    appendToDraft(NEW_CHAT_DRAFT, "notes");
    expect(useDraftStore.getState().drafts[NEW_CHAT_DRAFT]).toBe("my question\n\nnotes");
  });
});
