// @vitest-environment happy-dom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { LAST_LOOKED_KEY } from "./lastLooked";
import { useLastLooked, type LastLooked } from "./useLastLooked";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const HOUR = 3_600_000;
const T0 = Date.parse("2026-12-08T09:00:00Z");
const SHOWN = T0 + 10 * 60_000;

let host: HTMLDivElement;
let root: Root;
let seen: LastLooked;
let hidden = false;

function Probe({ shownAt }: { shownAt: number | null }) {
  seen = useLastLooked(shownAt);
  return null;
}

const stored = () => localStorage.getItem(LAST_LOOKED_KEY);

function setHidden(value: boolean) {
  hidden = value;
  act(() => {
    document.dispatchEvent(new Event("visibilitychange"));
  });
}

function mount(shownAt: number | null = SHOWN) {
  act(() => root.render(createElement(Probe, { shownAt })));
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

  it("writes the time of the data shown, not the time of the hide, and leaves since alone", () => {
    mount();
    const first = seen;
    vi.setSystemTime(T0 + HOUR);
    setHidden(true);
    expect(stored()).toBe(String(SHOWN));
    expect(seen).toBe(first);
  });

  it("writes the newest shown time it was given", () => {
    mount();
    mount(SHOWN + HOUR);
    setHidden(true);
    expect(stored()).toBe(String(SHOWN + HOUR));
  });

  it("never moves the marker while nothing has been shown", () => {
    localStorage.setItem(LAST_LOOKED_KEY, String(T0 - 5 * HOUR));
    mount(null);
    setHidden(true);
    act(() => {
      window.dispatchEvent(new Event("pagehide"));
    });
    act(() => root.unmount());
    root = createRoot(host);
    expect(stored()).toBe(String(T0 - 5 * HOUR));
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
    setHidden(true);
    vi.setSystemTime(T0 + 4 * HOUR);
    setHidden(false);
    expect(seen).toEqual({ sinceEpochMs: SHOWN, marked: true });
  });

  it("writes the shown time on pagehide", () => {
    mount();
    act(() => {
      window.dispatchEvent(new Event("pagehide"));
    });
    expect(stored()).toBe(String(SHOWN));
  });

  it("writes the shown time on unmount", () => {
    mount();
    act(() => root.unmount());
    expect(stored()).toBe(String(SHOWN));
    root = createRoot(host);
  });

  it("stops listening after unmount", () => {
    mount();
    act(() => root.unmount());
    root = createRoot(host);
    localStorage.clear();
    window.dispatchEvent(new Event("pagehide"));
    setHidden(true);
    expect(stored()).toBeNull();
  });
});
