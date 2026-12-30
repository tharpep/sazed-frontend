// @vitest-environment happy-dom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/api/client", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/api/client")>()),
  apiFetch: vi.fn(),
}));

import { apiFetch } from "@/api/client";
import type { Tier } from "@/features/display/usePresence";
import { PHONE_QUERY } from "@/hooks/useIsMobile";
import { loadViews, useNavStore } from "@/store/navStore";

import { cameNear, countConsoleOpens, stepStay, useWallOpens, type Stay } from "./countOpens";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const SECOND = 1000;
const MINUTE = 60 * SECOND;

const sent = () =>
  vi.mocked(apiFetch).mock.calls.map(([path, options]) => {
    expect(path).toBe("/use/opens");
    expect(options?.method).toBe("POST");
    return JSON.parse(options?.body as string) as { page: string; device: string };
  });
const pages = () => sent().map((s) => s.page);

beforeEach(() => {
  vi.mocked(apiFetch).mockReset().mockResolvedValue(null);
});

describe("stepStay", () => {
  type Look = [at: number, page: string, visible: boolean];

  function countedWithNoTimer(...looks: Look[]) {
    let stay: Stay | null = null;
    const opens: string[] = [];
    for (const [at, page, visible] of looks) {
      const next: ReturnType<typeof stepStay> = stepStay(stay, page, visible, at);
      stay = next.stay;
      if (next.open) opens.push(next.open);
    }
    return opens;
  }

  it("counts nothing under 3 seconds", () => {
    expect(countedWithNoTimer([0, "a:x", true], [2999, "a:x", true])).toEqual([]);
    expect(countedWithNoTimer([0, "a:x", true], [2999, "b:y", true])).toEqual([]);
    expect(countedWithNoTimer([0, "a:x", true], [2999, "a:x", false])).toEqual([]);
  });

  it("counts one open at 3 seconds", () => {
    expect(countedWithNoTimer([0, "a:x", true], [3000, "a:x", true])).toEqual(["a:x"]);
  });

  it("says how long is left to wait, and nothing once counted or hidden", () => {
    const first = stepStay(null, "a:x", true, 0);
    expect(first.wait).toBe(3000);
    const later = stepStay(first.stay, "a:x", true, 1000);
    expect(later.wait).toBe(2000);
    expect(stepStay(later.stay, "a:x", true, 3000).wait).toBeNull();
    expect(stepStay(later.stay, "a:x", false, 2000).wait).toBeNull();
  });

  it("counts a page left open once", () => {
    expect(countedWithNoTimer([0, "a:x", true], [3000, "a:x", true], [6000, "a:x", true], [60 * MINUTE, "a:x", true])).toEqual([
      "a:x",
    ]);
  });

  it("counts again after leaving and coming back", () => {
    expect(
      countedWithNoTimer([0, "a:x", true], [3000, "a:x", true], [4000, "b:y", true], [5000, "a:x", true], [8000, "a:x", true]),
    ).toEqual(["a:x", "a:x"]);
  });

  it("starts over when the tab is hidden before 3 seconds", () => {
    const looks: Look[] = [
      [0, "a:x", true],
      [2000, "a:x", false],
      [2500, "a:x", true],
    ];
    expect(countedWithNoTimer(...looks, [5499, "a:x", true])).toEqual([]);
    expect(countedWithNoTimer(...looks, [5500, "a:x", true])).toEqual(["a:x"]);
  });

  const counted: Look[] = [
    [0, "a:x", true],
    [3000, "a:x", true],
    [4000, "a:x", false],
  ];

  it("counts again 3 seconds after coming back from 5 minutes hidden", () => {
    const back = 4000 + 5 * MINUTE;
    expect(countedWithNoTimer(...counted, [back, "a:x", true], [back + 2999, "a:x", true])).toEqual(["a:x"]);
    expect(countedWithNoTimer(...counted, [back, "a:x", true], [back + 3000, "a:x", true])).toEqual(["a:x", "a:x"]);
  });

  it("does not count again after a look away of one millisecond less", () => {
    const back = 4000 + 5 * MINUTE - 1;
    expect(countedWithNoTimer(...counted, [back, "a:x", true], [back + 3000, "a:x", true], [back + MINUTE, "a:x", true])).toEqual([
      "a:x",
    ]);
  });

  it("measures the time away from when the tab was first hidden", () => {
    const back = 4000 + 5 * MINUTE;
    expect(countedWithNoTimer(...counted, [back - 1000, "a:x", false], [back, "a:x", true], [back + 3000, "a:x", true])).toEqual([
      "a:x",
      "a:x",
    ]);
  });

  it("does not add two short looks away together", () => {
    expect(
      countedWithNoTimer(
        ...counted,
        [4 * MINUTE, "a:x", true],
        [4 * MINUTE + 1000, "a:x", false],
        [8 * MINUTE, "a:x", true],
        [9 * MINUTE, "a:x", true],
      ),
    ).toEqual(["a:x"]);
  });

  it("counts the first page on moving away after 3 seconds, when no timer fired", () => {
    expect(countedWithNoTimer([0, "a:x", true], [3000, "b:y", true])).toEqual(["a:x"]);
    expect(countedWithNoTimer([0, "a:x", true], [3000, "b:y", true], [6000, "b:y", true])).toEqual(["a:x", "b:y"]);
  });

  it("counts the page on hiding the tab after 3 seconds, when no timer fired", () => {
    expect(countedWithNoTimer([0, "a:x", true], [3500, "a:x", false], [4000, "a:x", true], [8000, "a:x", true])).toEqual(["a:x"]);
  });

  it("counts nothing for a page changed to while the tab is hidden, until it is seen", () => {
    const looks: Look[] = [
      [0, "a:x", false],
      [MINUTE, "b:y", false],
      [2 * MINUTE, "b:y", true],
    ];
    expect(countedWithNoTimer(...looks, [2 * MINUTE + 2999, "b:y", true])).toEqual([]);
    expect(countedWithNoTimer(...looks, [2 * MINUTE + 3000, "b:y", true])).toEqual(["b:y"]);
  });
});

const realMatchMedia = window.matchMedia;
let visibility: DocumentVisibilityState;

function screenIs({ narrow, coarse }: { narrow: boolean; coarse: boolean }) {
  Object.defineProperty(window, "matchMedia", {
    configurable: true,
    writable: true,
    value: (query: string) =>
      ({
        matches: query === PHONE_QUERY ? narrow : query === "(pointer: coarse)" ? coarse : false,
        media: query,
        addEventListener: () => undefined,
        removeEventListener: () => undefined,
      }) as unknown as MediaQueryList,
  });
}

function turn(to: DocumentVisibilityState) {
  visibility = to;
  document.dispatchEvent(new Event("visibilitychange"));
}

const wait = (ms: number) => vi.advanceTimersByTimeAsync(ms);
const go = (...to: Parameters<ReturnType<typeof useNavStore.getState>["go"]>) => useNavStore.getState().go(...to);

describe("countConsoleOpens", () => {
  let stop: (() => void) | undefined;
  const start = () => {
    stop = countConsoleOpens();
  };

  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-30T12:00:00Z"));
    vi.stubEnv("PROD", true);
    visibility = "visible";
    vi.spyOn(document, "visibilityState", "get").mockImplementation(() => visibility);
    screenIs({ narrow: false, coarse: false });
    useNavStore.setState({ hub: "home", view: loadViews(null), open: {}, read: {}, sheet: {} });
  });

  afterEach(() => {
    stop?.();
    stop = undefined;
    Object.defineProperty(window, "matchMedia", { configurable: true, writable: true, value: realMatchMedia });
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  it("posts the page on screen as hub:view after 3 seconds, and once", async () => {
    start();
    await wait(2999);
    expect(sent()).toEqual([]);
    await wait(1);
    expect(sent()).toEqual([{ page: "home:home", device: "pc" }]);
    await wait(60 * MINUTE);
    expect(sent()).toHaveLength(1);
  });

  it("counts the next page 3 seconds after it comes up, and a page come back to", async () => {
    start();
    await wait(3000);
    go("work", "board");
    await wait(2999);
    expect(pages()).toEqual(["home:home"]);
    await wait(1);
    go("home");
    await wait(3000);
    expect(pages()).toEqual(["home:home", "work:board", "home:home"]);
  });

  it("counts nothing for a page passed through", async () => {
    start();
    await wait(1000);
    go("work", "board");
    await wait(2999);
    go("system", "counts");
    await wait(3000);
    expect(pages()).toEqual(["system:counts"]);
  });

  it("does not restart the 3 seconds when something else in the console changes", async () => {
    start();
    await wait(2000);
    useNavStore.getState().setScroll("home:home", 40);
    await wait(1000);
    expect(pages()).toEqual(["home:home"]);
  });

  it.each([
    ["a phone-sized touch screen", true, true, "phone"],
    ["a narrow window with a mouse", true, false, "pc"],
    ["a large touch screen", false, true, "pc"],
    ["a desktop", false, false, "pc"],
  ])("calls %s by its device", async (_name, narrow, coarse, device) => {
    screenIs({ narrow, coarse });
    start();
    await wait(3000);
    expect(sent()).toEqual([{ page: "home:home", device }]);
  });

  it("counts nothing while the tab is hidden, and starts over when it shows", async () => {
    visibility = "hidden";
    start();
    await wait(MINUTE);
    expect(sent()).toEqual([]);
    turn("visible");
    await wait(2000);
    turn("hidden");
    await wait(MINUTE);
    turn("visible");
    await wait(2999);
    expect(sent()).toEqual([]);
    await wait(1);
    expect(pages()).toEqual(["home:home"]);
  });

  it("counts again after 5 minutes away, and not after less", async () => {
    start();
    await wait(3000);
    turn("hidden");
    await wait(5 * MINUTE - 1);
    turn("visible");
    await wait(MINUTE);
    expect(pages()).toEqual(["home:home"]);
    turn("hidden");
    await wait(5 * MINUTE);
    turn("visible");
    await wait(2999);
    expect(pages()).toEqual(["home:home"]);
    await wait(1);
    expect(pages()).toEqual(["home:home", "home:home"]);
  });

  it("drops an open that can't be sent, showing and throwing nothing", async () => {
    vi.mocked(apiFetch).mockRejectedValue(new Error("offline"));
    const errors = vi.spyOn(console, "error");
    const warnings = vi.spyOn(console, "warn");
    const before = document.body.innerHTML;
    expect(start).not.toThrow();
    await wait(3000);
    expect(pages()).toEqual(["home:home"]);
    await wait(MINUTE);
    expect(pages()).toEqual(["home:home"]);
    expect(document.body.innerHTML).toBe(before);
    expect(errors).not.toHaveBeenCalled();
    expect(warnings).not.toHaveBeenCalled();
    go("work", "board");
    await wait(3000);
    expect(pages()).toEqual(["home:home", "work:board"]);
  });

  it("is stopped by the function it returns", async () => {
    start();
    await wait(2000);
    stop?.();
    await wait(MINUTE);
    go("work", "board");
    await wait(MINUTE);
    turn("hidden");
    await wait(5 * MINUTE);
    turn("visible");
    await wait(MINUTE);
    expect(sent()).toEqual([]);
  });

  it("sends nothing outside a production build", async () => {
    vi.stubEnv("PROD", false);
    start();
    await wait(3000);
    go("work", "board");
    await wait(3000);
    expect(apiFetch).not.toHaveBeenCalled();
  });
});

describe("cameNear", () => {
  it.each<[Tier | null, Tier | null, boolean]>([
    ["idle", "near", true],
    ["far", "near", true],
    ["near", "near", false],
    [null, "near", false],
    [null, null, false],
    ["near", "far", false],
    ["idle", "far", false],
    ["far", "idle", false],
    ["far", null, false],
  ])("from %s to %s is %s", (from, to, near) => {
    expect(cameNear(from, to)).toBe(near);
  });
});

describe("useWallOpens", () => {
  let root: Root;

  function Wall({ tier }: { tier: Tier | null }) {
    useWallOpens(tier);
    return null;
  }
  const show = (tier: Tier | null) => act(async () => root.render(createElement(Wall, { tier })));
  const walk = async (...tiers: (Tier | null)[]) => {
    for (const tier of tiers) await show(tier);
  };

  beforeEach(() => {
    vi.stubEnv("PROD", true);
    root = createRoot(document.createElement("div"));
  });

  afterEach(() => {
    act(() => root.unmount());
    vi.unstubAllEnvs();
  });

  it("counts none for the first reading or for staying near", async () => {
    await walk("near", "near", "near");
    expect(sent()).toEqual([]);
  });

  it("counts one wall open each time someone comes near", async () => {
    await walk("idle", "near");
    expect(sent()).toEqual([{ page: "display", device: "wall" }]);
    await walk("near", "far");
    expect(sent()).toHaveLength(1);
    await walk("near", "near");
    expect(sent()).toHaveLength(2);
  });

  it("counts none while the display runs by itself", async () => {
    await walk("near", "far", "idle", "far", "idle");
    expect(sent()).toEqual([]);
  });

  it("takes the first reading after none as a first reading", async () => {
    await walk(null, "near");
    expect(sent()).toEqual([]);
  });

  it("drops an open that can't be sent", async () => {
    vi.mocked(apiFetch).mockRejectedValue(new Error("offline"));
    await walk("far", "near", "far");
    expect(sent()).toHaveLength(1);
  });

  it("sends nothing outside a production build", async () => {
    vi.stubEnv("PROD", false);
    await walk("far", "near");
    expect(apiFetch).not.toHaveBeenCalled();
  });
});
