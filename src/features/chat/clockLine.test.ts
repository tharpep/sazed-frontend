import { describe, expect, it } from "vitest";

import { withoutClockLine } from "./clockLine";

describe("withoutClockLine", () => {
  it("drops the stored clock line", () => {
    expect(withoutClockLine("[Thursday, December 03, 2026 06:19 AM UTC]\nwhat's on my board?")).toBe("what's on my board?");
  });

  it("drops a clock line with a zone name", () => {
    expect(withoutClockLine("[Monday, March 02, 2026 09:05 PM America/New_York]\nhi\nthere")).toBe("hi\nthere");
  });

  it("drops a clock line that carries the device's location", () => {
    expect(withoutClockLine("[Saturday, December 05, 2026 10:10 AM Europe/London | lat 51.5074, lng -0.1278]\nhi")).toBe("hi");
    expect(withoutClockLine("[Saturday, December 05, 2026 10:10 AM UTC | lat -33.8688, lng 151.2093]\nhi")).toBe("hi");
    expect(withoutClockLine("[Saturday, December 05, 2026 10:10 AM UTC | lat 40.0, lng -1.5e-05]\nhi")).toBe("hi");
  });

  it("drops only the clock line when an [On screen] block follows it", () => {
    const stored = "[Saturday, December 05, 2026 10:10 AM UTC | lat 51.5, lng -0.12]\n[On screen]\n- Next up: dentist\nwhat time?";
    expect(withoutClockLine(stored)).toBe("[On screen]\n- Next up: dentist\nwhat time?");
  });

  it("keeps a bracketed first line with a location-like tail that is no clock line", () => {
    const text = "[Saturday | lat 1, lng 2]\nhi";
    expect(withoutClockLine(text)).toBe(text);
  });

  it("keeps a message the user started with brackets", () => {
    expect(withoutClockLine("[x] done\nnext")).toBe("[x] done\nnext");
  });

  it("keeps a bracketed first line of the user's own", () => {
    expect(withoutClockLine("[Draft for the landlord]\nHi, the boiler is out again.")).toBe("[Draft for the landlord]\nHi, the boiler is out again.");
  });

  it("keeps a bracket line that is not the first line", () => {
    const text = "note\n[Thursday, December 03, 2026 06:19 AM UTC]\nrest";
    expect(withoutClockLine(text)).toBe(text);
  });
});
