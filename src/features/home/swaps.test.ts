import { afterEach, describe, expect, it, vi } from "vitest";

import { arrange, localDay, nextIn, PRIORITIES } from "./swaps";

const items = (...keys: string[]) => keys.map((key) => ({ key }));
const keys = (list: readonly { key: string }[]) => list.map((c) => c.key);
const swap = (out_key: string, in_key: string) => ({ out_key, in_key });

const three = (candidates: { key: string }[], swaps: ReturnType<typeof swap>[]) =>
  keys(arrange(candidates, swaps).slice(0, PRIORITIES));

describe("arrange", () => {
  const day = items("a", "b", "c", "d", "e");

  it("keeps the natural order when nothing was swapped", () => {
    expect(keys(arrange(day, []))).toEqual(["a", "b", "c", "d", "e"]);
  });

  it("puts the replacement where the swapped-out one stood, and takes it from its old place", () => {
    expect(keys(arrange(day, [swap("b", "d")]))).toEqual(["a", "d", "c", "e"]);
  });

  it("follows a chain of swaps in the same place", () => {
    expect(keys(arrange(day, [swap("a", "d"), swap("d", "e")]))).toEqual(["e", "b", "c"]);
  });

  it("goes back one step when the newest of two swaps is undone", () => {
    const swaps = [swap("a", "d"), swap("b", "e")];
    expect(three(day, swaps)).toEqual(["d", "e", "c"]);
    expect(three(day, swaps.slice(0, -1))).toEqual(["d", "b", "c"]);
    expect(three(day, [])).toEqual(["a", "b", "c"]);
  });

  it("leaves the candidates it was given alone", () => {
    const given = items("a", "b", "c", "d");
    arrange(given, [swap("a", "d")]);
    expect(keys(given)).toEqual(["a", "b", "c", "d"]);
  });

  it("moves the next one up when a shown task is finished", () => {
    const swaps = [swap("b", "d")];
    expect(three(day, swaps)).toEqual(["a", "d", "c"]);
    expect(three(items("b", "c", "d", "e"), swaps)).toEqual(["d", "c", "e"]);
  });

  it("only removes the swapped-out one when its replacement has vanished", () => {
    expect(three(day, [swap("a", "gone")])).toEqual(["b", "c", "d"]);
  });

  it("still applies a later swap after an earlier replacement has vanished", () => {
    expect(three(day, [swap("a", "gone"), swap("b", "d")])).toEqual(["d", "c", "e"]);
  });

  it("shows the natural three when a swap's base was undone on another device", () => {
    expect(three(day, [swap("d", "e")])).toEqual(["a", "b", "c"]);
  });
});

describe("nextIn", () => {
  it("is the first candidate past the three shown", () => {
    expect(nextIn(items("a", "b", "c", "d", "e"), [])?.key).toBe("d");
  });

  it("skips what was already swapped out today", () => {
    expect(nextIn(items("a", "b", "c", "d", "e"), [swap("a", "d")])?.key).toBe("e");
  });

  it("skips every stored out_key and in_key, even when only the later swap of a chain is left", () => {
    expect(nextIn(items("1", "b", "c", "2", "3", "4"), [swap("2", "3")])?.key).toBe("4");
  });

  it("is null when only three candidates exist", () => {
    expect(nextIn(items("a", "b", "c"), [])).toBeNull();
  });

  it("is null when every other candidate has been used", () => {
    expect(nextIn(items("a", "b", "c", "d"), [swap("a", "d")])).toBeNull();
  });
});

describe("localDay", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("turns over at the device's own midnight and pads the month and day", () => {
    expect(localDay(new Date(2026, 0, 4, 23, 59, 59, 999))).toBe("2026-01-04");
    expect(localDay(new Date(2026, 0, 5, 0, 0, 0, 0))).toBe("2026-01-05");
  });

  it.each([
    ["ahead of UTC", "Pacific/Kiritimati", "2026-12-31T23:30:00Z", "2027-01-01"],
    ["behind UTC", "Etc/GMT+12", "2027-01-01T00:30:00Z", "2026-12-31"],
  ])("gives the local date, not the UTC one, on a device %s", (_name, zone, instant, day) => {
    vi.stubEnv("TZ", zone);
    expect(localDay(new Date(instant))).toBe(day);
  });
});
