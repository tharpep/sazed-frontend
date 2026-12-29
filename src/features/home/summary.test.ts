import { describe, expect, it } from "vitest";

import type { Project } from "@/api/projects";

import { projectsByRank } from "./summary";

describe("projectsByRank", () => {
  it("keeps active projects, ranked first, unranked last", () => {
    const projects = [
      { id: "u", state: "active", rank: null },
      { id: "p", state: "paused", rank: 1 },
      { id: "b", state: "active", rank: 2 },
      { id: "a", state: "active", rank: 1 },
    ] as Project[];
    expect(projectsByRank(projects).map((p) => p.id)).toEqual(["a", "b", "u"]);
  });

  it("drops parked projects and keeps one with no tier", () => {
    const projects = [
      { id: "old", state: "active", rank: 1, tier: "parked" },
      { id: "live", state: "active", rank: 2, tier: "active" },
      { id: "plain", state: "active", rank: 3 },
    ] as Project[];
    expect(projectsByRank(projects).map((p) => p.id)).toEqual(["live", "plain"]);
  });
});
