import { describe, expect, it } from "vitest";

import type { Automation } from "@/api/automations";
import type { Project } from "@/api/projects";

import { nextRun, projectsByRank } from "./summary";

function at(h: number, m = 0): string {
  return new Date(2026, 10, 12, h, m).toISOString();
}

function auto(name: string, over: Partial<Automation>): Automation {
  return { id: name, name, enabled: true, next_run_at: null, last_run_at: null, last_status: null, ...over } as Automation;
}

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

describe("the automations line", () => {
  const brief = auto("Morning brief", { next_run_at: new Date(2026, 10, 13, 7).toISOString() });
  const later = auto("Backup check", { next_run_at: new Date(2026, 10, 14, 7).toISOString() });
  const paused = auto("Paused", { enabled: false, next_run_at: at(13) });

  it("picks the next enabled run", () => {
    expect(nextRun([later, paused, brief])?.name).toBe("Morning brief");
  });
});
