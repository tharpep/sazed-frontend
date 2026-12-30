import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { HalfLine, LandedLine, NextLine } from "@/api/projects";

import { actWords, halfNote, halfTone, isMine, isPlain, landedNote } from "./model";

const next = (act: string, over: Partial<NextLine> = {}): NextLine => ({
  text: "Hang the gate",
  act,
  card_id: "item:c1",
  workstream_id: null,
  since: "2026-12-22",
  ...over,
});

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date("2026-12-30T12:00:00"));
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
});

describe("the words under Next", () => {
  it.each<[string, Partial<NextLine>, string]>([
    ["merge", {}, "Merge it, waiting since 22 Dec"],
    ["merge", { since: null }, "Merge it, waiting"],
    ["answer", {}, "Answer it"],
    ["fix", {}, "Fix it, stopped since 22 Dec"],
    ["fix", { since: null }, "Fix it, stopped"],
    ["resume", {}, "Pick it up, stopped since 22 Dec"],
    ["resume", { since: null }, "Pick it up, stopped"],
    ["hand", {}, "By hand, nobody else can"],
    ["start", {}, "Start it, the plan has your yes"],
    ["plan", {}, "Read the plan"],
    ["ask", {}, "Ask for a plan"],
    ["close", {}, "Close it, its pull request is finished"],
    ["close_step", { card_id: null, workstream_id: "w1" }, "Close the step, its cards are done"],
    ["split", { card_id: null, workstream_id: "w1" }, "Split it into cards"],
    ["split", { card_id: null }, "Add its first steps"],
    ["wait", { card_id: null }, "Nothing to tap, it is moving"],
    ["unpark", { card_id: null }, "Bring them back or drop them"],
    ["unpark", { card_id: null, workstream_id: "w1" }, "Bring them back or drop them"],
    ["finish", { card_id: null }, "Everything is done"],
  ])("%s %o reads %s", (act, over, words) => {
    expect(actWords(next(act, over))).toBe(words);
  });

  it.each(["rehearse", "constructor", "toString", ""])("says nothing for an act it does not know: %j", (act) => {
    expect(actWords(next(act))).toBeNull();
    expect(isMine(next(act))).toBe(false);
    expect(isPlain(next(act))).toBe(false);
  });

  it("calls only merge, answer and hand yours", () => {
    const acts = ["merge", "answer", "fix", "resume", "hand", "start", "plan", "ask", "close", "close_step", "split", "wait", "unpark", "finish"];
    expect(acts.filter((act) => isMine(next(act)))).toEqual(["merge", "answer", "hand"]);
  });

  it.each(["America/Los_Angeles", "Pacific/Auckland"])("keeps the day Sazed sent, read in %s", (zone) => {
    vi.stubEnv("TZ", zone);
    expect(actWords(next("merge", { since: "2026-12-01" }))).toBe("Merge it, waiting since 1 Dec");
  });
});

describe("when something landed", () => {
  const landed = (over: Partial<LandedLine>): LandedLine => ({
    text: "Paint the shed",
    card_id: "item:c1",
    count: 1,
    from: "2026-12-30",
    to: "2026-12-30",
    ...over,
  });

  it.each<[string, Partial<LandedLine>, string, string]>([
    ["one card", {}, "30 Dec", "30 Dec"],
    ["a burst on one day", { count: 2 }, "and 1 more · 30 Dec", "+1 · 30 Dec"],
    ["a burst over a week gives its newest day", { count: 7, from: "2026-12-23" }, "and 6 more · 30 Dec", "+6 · 30 Dec"],
    ["a step", { card_id: null, count: 0, from: null, to: null }, "A step, no date kept", "step"],
    ["a card with no date", { from: null, to: null }, "", ""],
    ["a burst with no date", { count: 3, from: null, to: null }, "and 2 more", "+2"],
  ])("%s", (_what, over, desk, phone) => {
    expect(landedNote(landed(over), false)).toBe(desk);
    expect(landedNote(landed(over), true)).toBe(phone);
  });
});

describe("what is half done", () => {
  const half = (over: Partial<HalfLine>): HalfLine => ({
    text: "Stain the bench",
    card_id: "item:c1",
    count: 1,
    moving: 0,
    state: "stopped",
    since: "2026-12-27",
    ...over,
  });

  it.each<[string, Partial<HalfLine>, string, string, string]>([
    ["one moving", { moving: 1, state: "moving" }, "moving", "moving", ""],
    ["all of three moving", { count: 3, moving: 3, state: "moving" }, "moving", "and 2 more · moving", "+2"],
    ["two of three moving", { count: 3, moving: 2, state: "moving" }, "moving", "and 2 more · 2 moving", "+2"],
    ["yours on top, one moving", { count: 2, moving: 1, state: "yours" }, "moving", "and 1 more · 1 moving", "+1"],
    ["yours", { state: "yours" }, "yours", "also waits for you", ""],
    ["yours among two", { count: 2, state: "yours" }, "yours", "and 1 more · also waits for you", "+1"],
    ["stopped", {}, "stopped", "stopped 27 Dec", ""],
    ["stopped among four", { count: 4 }, "stopped", "and 3 more · stopped 27 Dec", "+3"],
    ["stopped with no date", { since: null }, "stopped", "stopped", ""],
  ])("%s", (_what, over, tone, desk, phone) => {
    expect(halfTone(half(over))).toBe(tone);
    expect(halfNote(half(over), false)).toBe(desk);
    expect(halfNote(half(over), true)).toBe(phone);
  });
});

describe("a date more than half a year old", () => {
  beforeEach(() => {
    vi.setSystemTime(new Date("2027-07-02T12:00:00"));
  });

  it.each<[string, () => string | null]>([
    ["a wait to merge", () => actWords(next("merge"))],
    ["a fix", () => actWords(next("fix"))],
    ["a pick up", () => actWords(next("resume"))],
    ["a stop", () => halfNote({ text: "a", card_id: "c", count: 1, moving: 0, state: "stopped", since: "2026-12-22" }, false)],
    ["a landing", () => landedNote({ text: "a", card_id: "c", count: 1, from: "2026-12-22", to: "2026-12-22" }, false)],
    ["a landing on a phone", () => landedNote({ text: "a", card_id: "c", count: 1, from: "2026-12-22", to: "2026-12-22" }, true)],
  ])("shows its year for %s", (_what, words) => {
    expect(words()).toMatch(/22 Dec,? 2026/);
  });

  it("is not shown for a few days ago, across the new year", () => {
    vi.setSystemTime(new Date("2027-01-02T12:00:00"));
    expect(actWords(next("merge", { since: "2026-12-29" }))).toBe("Merge it, waiting since 29 Dec");
  });
});
