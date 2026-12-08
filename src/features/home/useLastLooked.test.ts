// @vitest-environment happy-dom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { LAST_LOOKED_KEY } from "./lastLooked";
import { useLastLooked, type LastLooked } from "./useLastLooked";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const HOUR = 3_600_000;
const T0 = Date.parse("2026-12-08T09:00:00Z");

let host: HTMLDivElement;
let root: Root;
let seen: LastLooked;
let hidden = false;

function Probe() {
  seen = useLastLooked();
  return null;
}

const stored = () => localStorage.getItem(LAST_LOOKED_KEY);

function setHidden(value: boolean) {
  hidden = value;
  act(() => {
    document.dispatchEvent(new Event("visibilitychange"));
  });
}

function mount() {
  act(() => root.render(createElement(Probe)));
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(T0);
  localStorage.clear();
  hidden = false;
  Object.defineProperty(document, "hidden", { configurable: true, get: () => hidden });
  host = document.createElement("div");
  root = createRoot(host);
});

afterEach(() => {
  act(() => root.unmount());
  vi.useRealTimers();
  Reflect.deleteProperty(document, "hidden");
});

describe("useLastLooked", () => {
  it("starts 24 hours back and unmarked without a marker", () => {
    mount();
    expect(seen).toEqual({ sinceEpochMs: T0 - 24 * HOUR, marked: false });
  });

  it("starts at the stored marker and says it is marked", () => {
    localStorage.setItem(LAST_LOOKED_KEY, String(T0 - 5 * HOUR));
    mount();
    expect(seen).toEqual({ sinceEpochMs: T0 - 5 * HOUR, marked: true });
  });

  it("reads the marker once and stays put while the page is visible", () => {
    localStorage.setItem(LAST_LOOKED_KEY, String(T0 - 5 * HOUR));
    mount();
    const first = seen;
    vi.setSystemTime(T0 + 2 * HOUR);
    localStorage.setItem(LAST_LOOKED_KEY, String(T0 + HOUR));
    mount();
    expect(seen).toBe(first);
  });

  it("writes now to the marker when the page goes hidden, and leaves since alone", () => {
    mount();
    const first = seen;
    vi.setSystemTime(T0 + HOUR);
    setHidden(true);
    expect(stored()).toBe(String(T0 + HOUR));
    expect(seen).toBe(first);
  });

  it("does not write when the page becomes visible", () => {
    mount();
    setHidden(true);
    localStorage.clear();
    setHidden(false);
    expect(stored()).toBeNull();
  });

  it("recomputes since from the marker when the page becomes visible again", () => {
    mount();
    vi.setSystemTime(T0 + HOUR);
    setHidden(true);
    vi.setSystemTime(T0 + 4 * HOUR);
    setHidden(false);
    expect(seen).toEqual({ sinceEpochMs: T0 + HOUR, marked: true });
  });

  it("writes now to the marker on pagehide", () => {
    mount();
    vi.setSystemTime(T0 + 30 * 60_000);
    act(() => {
      window.dispatchEvent(new Event("pagehide"));
    });
    expect(stored()).toBe(String(T0 + 30 * 60_000));
  });

  it("writes now to the marker on unmount", () => {
    mount();
    vi.setSystemTime(T0 + 2 * HOUR);
    act(() => root.unmount());
    expect(stored()).toBe(String(T0 + 2 * HOUR));
    root = createRoot(host);
  });

  it("stops listening after unmount", () => {
    mount();
    act(() => root.unmount());
    root = createRoot(host);
    vi.setSystemTime(T0 + 3 * HOUR);
    window.dispatchEvent(new Event("pagehide"));
    setHidden(true);
    expect(stored()).toBe(String(T0));
  });
});
