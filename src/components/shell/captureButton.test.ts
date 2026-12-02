import { describe, expect, it } from "vitest";

import { HUB_VIEWS } from "@/nav/hubViews";
import { showsCapture } from "./captureButton";

const everyView = HUB_VIEWS.flatMap((h) => h.views.map((v) => [h.id, v.id] as const));

describe("showsCapture on phones", () => {
  it("hides on Chat, Home and Notes", () => {
    expect(showsCapture("chat", "list", true)).toBe(false);
    expect(showsCapture("chat", "conversation", true)).toBe(false);
    expect(showsCapture("home", "home", true)).toBe(false);
    expect(showsCapture("library", "notes", true)).toBe(false);
  });

  it("shows on every other view", () => {
    const shown = everyView.filter(([hub, view]) => showsCapture(hub, view, true));
    expect(shown).toHaveLength(everyView.length - 4);
    expect(showsCapture("work", "board", true)).toBe(true);
    expect(showsCapture("library", "knowledge", true)).toBe(true);
    expect(showsCapture("apps", "finance", true)).toBe(true);
  });
});

describe("showsCapture on desktop", () => {
  it("hides only on Notes, where the inline box already captures", () => {
    const hidden = everyView.filter(([hub, view]) => !showsCapture(hub, view, false));
    expect(hidden).toEqual([["library", "notes"]]);
  });
});
