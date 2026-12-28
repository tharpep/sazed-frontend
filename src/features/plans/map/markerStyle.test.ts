import { describe, expect, it } from "vitest";

import { markerClass } from "./markerStyle";
import type { StopStatus } from "./model";

const STATUSES: StopStatus[] = ["done", "needs_me", "in_flight", "blocked", "next", "planned", "dropped"];

describe("markerClass", () => {
  it("gives each of the seven statuses its own filled style", () => {
    const styles = STATUSES.map((s) => markerClass(s, false));
    expect(styles.every((c) => c.length > 0)).toBe(true);
    expect(new Set(styles).size).toBe(STATUSES.length);
  });

  it("draws a by-hand stop differently from the same status read off the board", () => {
    for (const s of STATUSES) expect(markerClass(s, true)).not.toBe(markerClass(s, false));
  });

  it("keeps the seven by-hand styles apart from each other", () => {
    expect(new Set(STATUSES.map((s) => markerClass(s, true))).size).toBe(STATUSES.length);
  });

  it("drops the solid fill of done and needs_me when the stop is by hand", () => {
    expect(markerClass("done", false)).toContain("bg-ok");
    expect(markerClass("done", true)).not.toContain("bg-ok");
    expect(markerClass("needs_me", false)).toContain("bg-warn");
    expect(markerClass("needs_me", true)).not.toContain("bg-warn");
  });

  it("separates dropped from planned in both fills", () => {
    expect(markerClass("dropped", false)).not.toBe(markerClass("planned", false));
    expect(markerClass("dropped", true)).not.toBe(markerClass("planned", true));
  });
});
