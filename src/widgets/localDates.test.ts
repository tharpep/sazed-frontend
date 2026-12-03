import { afterAll, describe, expect, it } from "vitest";

import { parseWhen } from "./CalendarWidget";
import { bucketOf, daysUntil, dueLabel } from "./TaskWidget";

// CI runs in UTC, where a local-date bug cannot show; New York has an offset and a fall-back day.
const ZONE = process.env.TZ;
process.env.TZ = "America/New_York";
afterAll(() => {
  if (ZONE === undefined) delete process.env.TZ;
  else process.env.TZ = ZONE;
});

describe("local dates, in New York time", () => {
  /** Proves the zone pin took: without it every test below would pass in UTC whatever the code does. */
  it("runs off UTC", () => {
    expect(new Date(2026, 11, 2).getTimezoneOffset()).toBe(300);
  });

  it("reads an all-day date as a local date, not UTC midnight", () => {
    expect(parseWhen("2026-12-02").getDate()).toBe(2);
    expect(parseWhen("2026-12-02").getHours()).toBe(0);
  });

  it("reads a due date's day and ignores its midnight-UTC time", () => {
    const now = new Date(2026, 11, 2, 23, 30);
    expect(daysUntil("2026-12-02T00:00:00.000Z", now)).toBe(0);
    expect(bucketOf({ due: "2026-12-01T00:00:00.000Z" }, now)).toBe("late");
    expect(bucketOf({ due: "2026-12-08T00:00:00.000Z" }, now)).toBe("week");
    expect(bucketOf({ due: "2026-12-09T00:00:00.000Z" }, now)).toBe("later");
    expect(bucketOf({ due: null }, now)).toBe("none");
  });

  it("names the right due day across the autumn clock change", () => {
    const now = new Date(2026, 10, 1, 9);
    expect(dueLabel({ due: "2026-11-03T00:00:00.000Z" }, now)?.text).toBe("Tue");
    expect(dueLabel({ due: "2026-11-10T00:00:00.000Z" }, now)?.text).toBe("10 Nov");
  });
});
