import { describe, expect, it } from "vitest";

import type { CalendarEvent } from "@/api/display";

import { chips, firstThing, week } from "./items";
import type { DisplayFeed } from "./useDisplayFeed";

const NOW = new Date(2026, 11, 19, 9);

const event = (id: string, start: Date): CalendarEvent => ({
  id,
  title: id,
  start: start.toISOString(),
  end: new Date(start.getTime() + 3_600_000).toISOString(),
  all_day: false,
});

function feed(over: Partial<DisplayFeed> = {}): DisplayFeed {
  return { events: [], mail: null, services: [], mediaFree: null, weather: null, online: true, ...over };
}

describe("the waiting chip", () => {
  it("counts what waits for an answer", () => {
    expect(chips(feed(), 3, false, false)[0]).toMatchObject({ key: "waiting", label: "3 waiting on you" });
  });

  it("is absent when nothing waits", () => {
    expect(chips(feed(), 0, false, false).some((c) => c.key === "waiting")).toBe(false);
  });
});

describe("times on the Display", () => {
  const events = [event("Dentist", new Date(2026, 11, 20, 14, 5))];

  it("are 24-hour in the week's rows", () => {
    expect(week(feed({ events }), NOW)[0].items[0].when).toBe("14:05");
  });

  it("are 24-hour on the night face", () => {
    expect(firstThing(feed({ events }), NOW)).toBe("Dentist at 14:05 tomorrow");
  });
});
