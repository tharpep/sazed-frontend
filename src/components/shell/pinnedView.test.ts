import { describe, expect, it } from "vitest";

import { HUB_VIEWS, isView } from "@/nav/hubViews";
import { NO_PIN, PINNABLE, currentSlot, resolvePin } from "./pinnedView";

const notes = PINNABLE.find((p) => p.key === "library.notes")!;
const board = PINNABLE.find((p) => p.key === "work.board")!;

describe("resolvePin", () => {
  it("defaults to Notes when nothing is stored or the key is unknown", () => {
    expect(resolvePin(null)).toBe(notes);
    expect(resolvePin("library.gone")).toBe(notes);
    expect(resolvePin("")).toBe(notes);
  });

  it("keeps a known pin and an explicit nothing", () => {
    expect(resolvePin("work.board")).toBe(board);
    expect(resolvePin(NO_PIN)).toBeNull();
  });

  it("only offers views the hubs have", () => {
    for (const p of PINNABLE) {
      expect(HUB_VIEWS.some((h) => h.id === p.hub && isView(h.id, p.view))).toBe(true);
      expect(p.key).toBe(`${p.hub}.${p.view}`);
    }
  });
});

describe("currentSlot", () => {
  it("lights the pinned slot instead of its hub while the pinned view is open", () => {
    expect(currentSlot("work", "board", board)).toBe("pinned");
    expect(currentSlot("library", "notes", notes)).toBe("pinned");
  });

  it("lights the hub on its other views, or with nothing pinned", () => {
    expect(currentSlot("work", "projects", board)).toBe("work");
    expect(currentSlot("library", "journal", notes)).toBe("library");
    expect(currentSlot("work", "board", null)).toBe("work");
  });
});
