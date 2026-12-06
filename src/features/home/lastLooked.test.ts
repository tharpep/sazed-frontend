import { describe, expect, it } from "vitest";

import { LAST_LOOKED_KEY, briefSinceEpochMs, readLastLookedEpochMs, writeLastLookedEpochMs } from "./lastLooked";

function memory(initial: Record<string, string> = {}) {
  const data = { ...initial };
  return {
    data,
    getItem: (key: string) => data[key] ?? null,
    setItem: (key: string, value: string) => {
      data[key] = value;
    },
  };
}

const throwing = {
  getItem: () => {
    throw new Error("blocked");
  },
  setItem: () => {
    throw new Error("quota");
  },
};

const NOW = Date.parse("2026-12-05T12:00:00Z");

describe("readLastLookedEpochMs", () => {
  it.each<[string, Record<string, string>, number | null]>([
    ["missing", {}, null],
    ["a stored time", { [LAST_LOOKED_KEY]: "1764936000000" }, 1764936000000],
    ["text", { [LAST_LOOKED_KEY]: "yesterday" }, null],
    ["empty", { [LAST_LOOKED_KEY]: "" }, null],
    ["negative", { [LAST_LOOKED_KEY]: "-5" }, null],
    ["a fraction", { [LAST_LOOKED_KEY]: "12.5" }, null],
  ])("reads %s", (_name, stored, expected) => {
    expect(readLastLookedEpochMs(memory(stored))).toBe(expected);
  });

  it("reads null when storage is missing or throws", () => {
    expect(readLastLookedEpochMs(null)).toBeNull();
    expect(readLastLookedEpochMs(throwing)).toBeNull();
  });
});

describe("writeLastLookedEpochMs", () => {
  it("writes one key that reads back the same", () => {
    const store = memory();
    writeLastLookedEpochMs(NOW, store);
    expect(store.data).toEqual({ [LAST_LOOKED_KEY]: String(NOW) });
    expect(readLastLookedEpochMs(store)).toBe(NOW);
  });

  it("swallows a store that refuses the write", () => {
    expect(() => writeLastLookedEpochMs(NOW, throwing)).not.toThrow();
    expect(() => writeLastLookedEpochMs(NOW, null)).not.toThrow();
  });
});

describe("briefSinceEpochMs", () => {
  it("starts at the marker when there is one", () => {
    const marker = NOW - 3_600_000;
    expect(briefSinceEpochMs(NOW, memory({ [LAST_LOOKED_KEY]: String(marker) }))).toBe(marker);
  });

  it("never starts after now, whatever the stored marker says", () => {
    expect(briefSinceEpochMs(NOW, memory({ [LAST_LOOKED_KEY]: String(NOW + 3_600_000) }))).toBe(NOW);
    expect(briefSinceEpochMs(NOW, memory({ [LAST_LOOKED_KEY]: "99999999999999999999" }))).toBe(NOW);
  });

  it("starts 24 hours before now without a usable marker", () => {
    const dayBefore = Date.parse("2026-12-04T12:00:00Z");
    expect(briefSinceEpochMs(NOW, memory())).toBe(dayBefore);
    expect(briefSinceEpochMs(NOW, memory({ [LAST_LOOKED_KEY]: "junk" }))).toBe(dayBefore);
    expect(briefSinceEpochMs(NOW, throwing)).toBe(dayBefore);
  });
});
