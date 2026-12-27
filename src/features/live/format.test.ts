import { describe, expect, it } from "vitest";

import { span } from "./format";

describe("span", () => {
  it("reads under a day as hours and minutes", () => {
    expect(span(45)).toBe("45s");
    expect(span(725)).toBe("12m");
    expect(span(3900)).toBe("1h 5m");
    expect(span(23 * 3600 + 59 * 60)).toBe("23h 59m");
  });

  it("reads a day or more as days and hours", () => {
    expect(span(86400)).toBe("1d");
    expect(span(29 * 3600 + 47 * 60)).toBe("1d 5h");
    expect(span(1321761)).toBe("15d 7h");
  });
});
