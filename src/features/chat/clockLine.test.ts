import { describe, expect, it } from "vitest";

import { withoutClockLine } from "./clockLine";

describe("withoutClockLine", () => {
  it("drops the stored clock line", () => {
    expect(withoutClockLine("[Thursday, December 03, 2026 06:19 AM UTC]\nwhat's on my board?")).toBe("what's on my board?");
  });

  it("drops a clock line with a zone name", () => {
    expect(withoutClockLine("[Monday, March 02, 2026 09:05 PM America/New_York]\nhi\nthere")).toBe("hi\nthere");
  });

  it("keeps a message the user started with brackets", () => {
    expect(withoutClockLine("[x] done\nnext")).toBe("[x] done\nnext");
  });

  it("keeps a bracket line that is not the first line", () => {
    const text = "note\n[Thursday, December 03, 2026 06:19 AM UTC]\nrest";
    expect(withoutClockLine(text)).toBe(text);
  });
});
