// @vitest-environment happy-dom
import { describe, expect, it, vi } from "vitest";

vi.mock("@ricky0123/vad-web", () => ({ MicVAD: { new: vi.fn() } }));

import { BacklogPage } from "@/features/backlog/BacklogPage";
import { LivePanel } from "@/features/live/LivePanel";

import { HUBS, viewDef } from "./hubs";

describe("the Work hub's pages", () => {
  it("maps now to the Now page, not the separate window's panel", () => {
    expect(viewDef("work", "now").component).not.toBe(LivePanel);
    expect(viewDef("work", "now").component.name).toBe("NowPage");
  });

  it("keeps Board on the backlog page", () => {
    expect(viewDef("work", "board").component).toBe(BacklogPage);
  });

  it("lists Now first, then Board", () => {
    const work = HUBS.find((h) => h.id === "work")!;
    expect(work.views.slice(0, 2).map((v) => [v.id, v.label])).toEqual([
      ["now", "Now"],
      ["board", "Board"],
    ]);
  });

  it("falls back to the Now page for a view Work does not have", () => {
    expect(viewDef("work", "nope").component.name).toBe("NowPage");
  });
});
