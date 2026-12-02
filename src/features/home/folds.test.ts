import { describe, expect, it } from "vitest";

import { DEFAULT_FOLDS, FOLDS_KEY, loadFolds, saveFolds } from "./folds";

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

describe("loadFolds", () => {
  it("starts with Needs you and Running open and the rest closed", () => {
    expect(loadFolds(memory())).toEqual(DEFAULT_FOLDS);
    expect(DEFAULT_FOLDS.needs && DEFAULT_FOLDS.running).toBe(true);
    expect(Object.entries(DEFAULT_FOLDS).filter(([, open]) => open).map(([id]) => id)).toEqual(["needs", "running"]);
  });

  it("keeps stored choices and fills the rest from the defaults", () => {
    const store = memory({ [FOLDS_KEY]: JSON.stringify({ needs: false, shipped: true }) });
    expect(loadFolds(store)).toEqual({ ...DEFAULT_FOLDS, needs: false, shipped: true });
  });

  it("ignores bad JSON, non-objects, non-boolean values and unknown ids", () => {
    expect(loadFolds(memory({ [FOLDS_KEY]: "{not json" }))).toEqual(DEFAULT_FOLDS);
    expect(loadFolds(memory({ [FOLDS_KEY]: "42" }))).toEqual(DEFAULT_FOLDS);
    const odd = memory({ [FOLDS_KEY]: JSON.stringify({ running: "no", gone: true }) });
    expect(loadFolds(odd)).toEqual(DEFAULT_FOLDS);
  });

  it("falls back to the defaults when storage is missing or throws", () => {
    expect(loadFolds(null)).toEqual(DEFAULT_FOLDS);
    const broken = {
      getItem: () => {
        throw new Error("blocked");
      },
      setItem: () => undefined,
    };
    expect(loadFolds(broken)).toEqual(DEFAULT_FOLDS);
  });
});

describe("saveFolds", () => {
  it("writes one JSON map that loads back the same", () => {
    const store = memory();
    const folds = { ...DEFAULT_FOLDS, needs: false, projects: true };
    saveFolds(folds, store);
    expect(Object.keys(store.data)).toEqual([FOLDS_KEY]);
    expect(loadFolds(store)).toEqual(folds);
  });

  it("swallows a store that refuses the write", () => {
    const full = {
      getItem: () => null,
      setItem: () => {
        throw new Error("quota");
      },
    };
    expect(() => saveFolds(DEFAULT_FOLDS, full)).not.toThrow();
  });
});
