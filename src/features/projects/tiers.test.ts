import { describe, expect, it } from "vitest";

import type { Project } from "@/api/projects";
import { parkedRows, quietText, splitProjects } from "./tiers";

const project = (id: string, rank: number | null, extra: Partial<Project> = {}) =>
  ({ id, rank, state: "active", ...extra }) as Project;

describe("splitProjects", () => {
  it("keeps rank order inside Active and inside Parked, unranked last", () => {
    const { active, parked } = splitProjects([
      project("p2", 6, { tier: "parked" }),
      project("a3", null, { tier: "active" }),
      project("a2", 2),
      project("p1", 5, { tier: "parked" }),
      project("a1", 1, { tier: "active" }),
    ]);
    expect(active.map((p) => p.id)).toEqual(["a1", "a2", "a3"]);
    expect(parked.map((p) => p.id)).toEqual(["p1", "p2"]);
  });

  it("counts a project with no tier as active and leaves a paused one in place", () => {
    const { active, parked } = splitProjects([
      project("a", 1),
      project("paused", 2, { state: "paused", tier: null }),
      project("b", 3, { tier: "active" }),
    ]);
    expect(active.map((p) => p.id)).toEqual(["a", "paused", "b"]);
    expect(parked).toEqual([]);
  });
});

describe("quietText", () => {
  const now = Date.parse("2026-12-09T12:00:00Z");
  const ago = (days: number) => new Date(now - days * 86_400_000).toISOString();

  it("counts whole days since the last activity", () => {
    expect(quietText(ago(34), now)).toBe("quiet 34 days");
    expect(quietText(ago(1), now)).toBe("quiet 1 day");
  });

  it("falls back to plain parked when Sazed sends no date", () => {
    expect(quietText(null, now)).toBe("parked");
    expect(quietText(undefined, now)).toBe("parked");
  });

  it("words each parked row", () => {
    const rows = parkedRows([project("p", 1, { tier: "parked", last_activity_at: ago(22) })], now);
    expect(rows.map((r) => r.quiet)).toEqual(["quiet 22 days"]);
  });
});
