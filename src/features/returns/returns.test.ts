import { describe, expect, it } from "vitest";

import type { NoteBack, Rhythm, Routine } from "@/api/returns";

import { backToday, caughtUp, choices, firstNext, left, nextAfter, realGap, rhythmText, sameTiming, whenText } from "./returns";

const TUESDAY = "2026-12-29";
const routine = (rhythm: Rhythm, next: string, over: Partial<Routine> = {}): Routine => ({
  kind: "routine",
  key: "r",
  title: "Bins",
  rhythm,
  last_done: null,
  next,
  gaps: [],
  can_undo: false,
  ...over,
});
const note = (on: string): NoteBack => ({ kind: "note", key: "n", path: "inbox/n.md", title: "Note", excerpt: "", saved: "2026-12-01", on });
const WEDNESDAY: Rhythm = { from: "weekday", weekday: 3 };
const TWO_WEEKS: Rhythm = { from: "done", every: 2, unit: "weeks" };

describe("choices", () => {
  it("offers the coming Saturday, and the one after on a weekend", () => {
    expect(choices(TUESDAY)[0]).toEqual({ label: "This weekend", on: "2027-01-02" });
    expect(choices("2027-01-02")[0]).toEqual({ label: "Next weekend", on: "2027-01-09" });
    expect(choices("2027-01-03")[0]).toEqual({ label: "Next weekend", on: "2027-01-09" });
  });

  it("keeps a month inside a short February", () => {
    expect(choices("2027-01-31")[1].on).toBe("2027-02-28");
  });
});

describe("the next date", () => {
  it("counts a late tick from the tick", () => {
    const sheets = routine(TWO_WEEKS, "2026-12-20", { last_done: "2026-12-06" });
    expect(nextAfter(sheets, TUESDAY)).toBe("2027-01-12");
  });

  it("moves a fixed day ticked early to the one after it", () => {
    expect(nextAfter(routine(WEDNESDAY, "2026-12-30"), TUESDAY)).toBe("2027-01-06");
  });

  it("moves a missed fixed day to the coming one", () => {
    expect(nextAfter(routine(WEDNESDAY, "2026-12-16"), TUESDAY)).toBe("2026-12-30");
  });

  it("keeps a missed fixed day until the next one is a day away", () => {
    const missed = routine(WEDNESDAY, "2026-12-23");
    expect(caughtUp(missed, "2026-12-28").next).toBe("2026-12-23");
    expect(caughtUp(missed, TUESDAY).next).toBe("2026-12-30");
  });

  it("uses the last day of a short month", () => {
    expect(firstNext({ rhythm: { from: "monthday", day: 31 }, last_done: null }, "2027-02-10")).toBe("2027-02-28");
    expect(nextAfter(routine({ from: "monthday", day: 31 }, "2027-02-28"), "2027-02-28")).toBe("2027-03-31");
    expect(rhythmText({ from: "monthday", day: 31 })).toBe("The last day of every month");
  });

  it("starts a routine that was never done today", () => {
    expect(firstNext({ rhythm: TWO_WEEKS, last_done: null }, TUESDAY)).toBe(TUESDAY);
  });

  it("sees a rename as the same timing", () => {
    expect(sameTiming({ rhythm: { from: "done", every: 2, unit: "weeks" }, last_done: null }, { rhythm: { unit: "weeks", from: "done", every: 2 }, last_done: null })).toBe(true);
    expect(sameTiming({ rhythm: TWO_WEEKS, last_done: null }, { rhythm: TWO_WEEKS, last_done: TUESDAY })).toBe(false);
  });
});

describe("what is back", () => {
  it("shows a fixed day from the day before, then notes and missed days, then the rest", () => {
    const list = backToday(
      {
        notes: [note(TUESDAY)],
        routines: [
          routine(TWO_WEEKS, "2026-12-28", { key: "sheets" }),
          routine({ from: "weekday", weekday: 0 }, "2026-12-27", { key: "missed" }),
          routine(WEDNESDAY, "2026-12-30", { key: "bins" }),
          routine({ from: "weekday", weekday: 4 }, "2026-12-31", { key: "too soon" }),
        ],
      },
      TUESDAY
    );
    expect(list.map((b) => b.key)).toEqual(["bins", "missed", "n", "sheets"]);
  });

  it("names a missed day by its date after a week", () => {
    const rent = routine({ from: "monthday", day: 5 }, "2026-12-05");
    expect(whenText(rent, "2026-12-08")).toBe("Was Saturday");
    expect(whenText(rent, "2026-12-20")).toBe("Was Sat 5 Dec");
  });

  it("empties the bar on the day", () => {
    expect(left(routine(TWO_WEEKS, "2027-01-05"), TUESDAY)).toBe(0.5);
    expect(left(routine(TWO_WEEKS, TUESDAY), TUESDAY)).toBe(0);
  });
});

describe("the gap really kept", () => {
  it("speaks only after three ticks that differ from the set gap", () => {
    const every: Rhythm = { from: "done", every: 3, unit: "months" };
    expect(realGap(routine(every, TUESDAY, { gaps: [70, 64] }))).toBeNull();
    expect(realGap(routine(every, TUESDAY, { gaps: [70, 64, 68] }))).toBe(68);
    expect(realGap(routine(every, TUESDAY, { gaps: [90, 88, 92] }))).toBeNull();
  });
});
