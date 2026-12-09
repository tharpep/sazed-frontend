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
  it("starts with Projects open and Elsewhere closed", () => {
    expect(DEFAULT_FOLDS).toEqual({ projects: true, elsewhere: false });
    expect(loadFolds(memory())).toEqual(DEFAULT_FOLDS);
  });

  it("keeps stored choices and fills the rest from the defaults", () => {
    const store = memory({ [FOLDS_KEY]: JSON.stringify({ projects: false }) });
    expect(loadFolds(store)).toEqual({ projects: false, elsewhere: false });
    const both = memory({ [FOLDS_KEY]: JSON.stringify({ projects: false, elsewhere: true }) });
    expect(loadFolds(both)).toEqual({ projects: false, elsewhere: true });
  });

  it("drops stored ids of folds that no longer exist", () => {
    const old = memory({ [FOLDS_KEY]: JSON.stringify({ needs: false, running: false, ready: true, done: true, shipped: true, elsewhere: true }) });
    const loaded = loadFolds(old);
    expect(loaded).toEqual({ projects: true, elsewhere: true });
    expect(Object.keys(loaded).sort()).toEqual(["elsewhere", "projects"]);
  });

  it("ignores bad JSON, non-objects, non-boolean values and unknown ids", () => {
    expect(loadFolds(memory({ [FOLDS_KEY]: "{not json" }))).toEqual(DEFAULT_FOLDS);
    expect(loadFolds(memory({ [FOLDS_KEY]: "42" }))).toEqual(DEFAULT_FOLDS);
    const odd = memory({ [FOLDS_KEY]: JSON.stringify({ projects: "no", gone: true }) });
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
    const folds = { projects: false, elsewhere: true };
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
