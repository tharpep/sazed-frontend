import { describe, expect, it } from "vitest";

import { HUB_VIEWS, firstView, isView } from "./hubViews";

const work = HUB_VIEWS.find((h) => h.id === "work")!;

describe("the Work hub's views", () => {
  it("are Now, Board, Projects and Plans, in that order", () => {
    expect(work.views.map((v) => v.id)).toEqual(["now", "board", "projects", "plans"]);
    expect(work.views.map((v) => v.label)).toEqual(["Now", "Board", "Projects", "Plans"]);
  });

  it("open on Now", () => {
    expect(firstView("work")).toBe("now");
  });

  it("make now a view of Work and of no other hub", () => {
    expect(isView("work", "now")).toBe(true);
    expect(isView("home", "now")).toBe(false);
  });
});
