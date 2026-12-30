// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/api/client", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/api/client")>()),
  apiFetch: vi.fn(),
}));

import { apiFetch } from "@/api/client";
import { TWO_PANES } from "@/features/chat/chatLayout";
import { PHONE_QUERY } from "@/hooks/useIsMobile";
import { loadViews, useNavStore } from "@/store/navStore";

import { countConsoleOpens } from "./countOpens";

const SECOND = 1000;
const MINUTE = 60 * SECOND;

const sent = () =>
  vi.mocked(apiFetch).mock.calls.map(([path, options]) => {
    expect(path).toBe("/use/opens");
    expect(options?.method).toBe("POST");
    return JSON.parse(options?.body as string) as { page: string; device: string };
  });
const pages = () => sent().map((s) => s.page);

const realMatchMedia = window.matchMedia;
let visibility: DocumentVisibilityState;
let stop: (() => void) | undefined;

function screenIs({ narrow, coarse, wide = !narrow }: { narrow: boolean; coarse: boolean; wide?: boolean }) {
  Object.defineProperty(window, "matchMedia", {
    configurable: true,
    writable: true,
    value: (query: string) =>
      ({
        matches: { [PHONE_QUERY]: narrow, [TWO_PANES]: wide, "(pointer: coarse)": coarse }[query] ?? false,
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

const start = () => {
  stop = countConsoleOpens();
};
const wait = (ms: number) => vi.advanceTimersByTimeAsync(ms);
const passWithNoTimer = (ms: number) => vi.setSystemTime(Date.now() + ms);
const go = (...to: Parameters<ReturnType<typeof useNavStore.getState>["go"]>) => useNavStore.getState().go(...to);
const somethingElseChanges = () => useNavStore.getState().setScroll("home:home", Date.now());

beforeEach(() => {
  vi.mocked(apiFetch).mockReset().mockResolvedValue(null);
  vi.useFakeTimers();
  vi.setSystemTime(new Date("2026-12-30T12:00:00Z"));
  vi.stubEnv("PROD", true);
  vi.spyOn(navigator, "webdriver", "get").mockReturnValue(false);
  visibility = "visible";
  vi.spyOn(document, "visibilityState", "get").mockImplementation(() => visibility);
  screenIs({ narrow: false, coarse: false });
  useNavStore.setState({ hub: "home", view: loadViews(null), open: {}, read: {}, sheet: {}, scroll: {} });
});

afterEach(() => {
  stop?.();
  stop = undefined;
  Object.defineProperty(window, "matchMedia", { configurable: true, writable: true, value: realMatchMedia });
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
  vi.useRealTimers();
});

describe("what counts as an open", () => {
  it("posts the page on screen as hub:view at 3 seconds and not before, and once", async () => {
    start();
    await wait(2999);
    expect(sent()).toEqual([]);
    await wait(1);
    expect(sent()).toEqual([{ page: "home:home", device: "pc" }]);
    await wait(60 * MINUTE);
    somethingElseChanges();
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
    somethingElseChanges();
    await wait(1000);
    expect(pages()).toEqual(["home:home"]);
  });

  it("counts the first page on moving away after 3 seconds, when no timer fired", async () => {
    start();
    passWithNoTimer(3000);
    go("work", "board");
    expect(pages()).toEqual(["home:home"]);
    await wait(3000);
    expect(pages()).toEqual(["home:home", "work:board"]);
  });

  it("counts the page on hiding the tab after 3 seconds, when no timer fired", async () => {
    start();
    passWithNoTimer(3500);
    turn("hidden");
    expect(pages()).toEqual(["home:home"]);
    turn("visible");
    await wait(MINUTE);
    expect(pages()).toEqual(["home:home"]);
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

  it("counts nothing for a page changed to while the tab is hidden, until it is seen", async () => {
    visibility = "hidden";
    start();
    await wait(MINUTE);
    go("work", "board");
    await wait(MINUTE);
    expect(sent()).toEqual([]);
    turn("visible");
    await wait(3000);
    expect(pages()).toEqual(["work:board"]);
  });
});

describe("coming back to a hidden tab", () => {
  beforeEach(async () => {
    start();
    await wait(3000);
    turn("hidden");
  });

  it("counts again 3 seconds after coming back from 5 minutes away", async () => {
    await wait(5 * MINUTE);
    turn("visible");
    await wait(2999);
    expect(pages()).toEqual(["home:home"]);
    await wait(1);
    expect(pages()).toEqual(["home:home", "home:home"]);
  });

  it("does not count again after one millisecond less", async () => {
    await wait(5 * MINUTE - 1);
    turn("visible");
    await wait(10 * MINUTE);
    expect(pages()).toEqual(["home:home"]);
  });

  it("measures the time away from when the tab was first hidden", async () => {
    await wait(4 * MINUTE);
    somethingElseChanges();
    turn("hidden");
    await wait(MINUTE);
    turn("visible");
    await wait(3000);
    expect(pages()).toEqual(["home:home", "home:home"]);
  });

  it("does not add two short looks away together", async () => {
    await wait(4 * MINUTE);
    turn("visible");
    await wait(1000);
    turn("hidden");
    await wait(4 * MINUTE);
    turn("visible");
    await wait(MINUTE);
    expect(pages()).toEqual(["home:home"]);
  });
});

describe("the device", () => {
  it.each([
    ["a phone-sized touch screen", true, true, "phone"],
    ["a narrow window with a mouse", true, false, "pc"],
    ["a large touch screen", false, true, "pc"],
    ["a desktop", false, false, "pc"],
  ])("calls %s by its name", async (_name, narrow, coarse, device) => {
    screenIs({ narrow, coarse });
    start();
    await wait(3000);
    expect(sent()).toEqual([{ page: "home:home", device }]);
  });
});

describe("Chat on a wide screen, where both halves show", () => {
  const BOTH = ["chat:conversation", "chat:list"];

  it.each(["list", "conversation"])("counts the list and the conversation with %s selected", async (view) => {
    go("chat", view);
    start();
    await wait(2999);
    expect(sent()).toEqual([]);
    await wait(1);
    expect(pages().sort()).toEqual(BOTH);
    expect(sent().map((s) => s.device)).toEqual(["pc", "pc"]);
  });

  it("counts neither again for selecting the other", async () => {
    go("chat", "list");
    start();
    await wait(3000);
    go("chat", "conversation");
    await wait(MINUTE);
    expect(pages().sort()).toEqual(BOTH);
  });

  it("counts both again after leaving Chat and coming back", async () => {
    go("chat", "list");
    start();
    await wait(3000);
    go("home");
    await wait(3000);
    go("chat", "conversation");
    await wait(3000);
    expect(pages().sort()).toEqual([...BOTH, ...BOTH, "home:home"].sort());
  });

  it("counts neither for Chat passed through", async () => {
    go("chat", "list");
    start();
    await wait(2999);
    go("home");
    await wait(3000);
    expect(pages()).toEqual(["home:home"]);
  });
});

describe.each([
  ["a phone", { narrow: true, coarse: true }],
  ["a window too narrow for both halves", { narrow: false, coarse: false, wide: false }],
])("Chat on %s", (_name, screen) => {
  beforeEach(() => screenIs(screen));

  it("counts only the selected page", async () => {
    go("chat", "list");
    start();
    await wait(3000);
    expect(pages()).toEqual(["chat:list"]);
    go("chat", "conversation");
    await wait(3000);
    expect(pages()).toEqual(["chat:list", "chat:conversation"]);
  });
});

describe("sending", () => {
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

  it("sends nothing when a program drives the browser", async () => {
    vi.spyOn(navigator, "webdriver", "get").mockReturnValue(true);
    start();
    await wait(3000);
    go("work", "board");
    await wait(3000);
    expect(apiFetch).not.toHaveBeenCalled();
  });
});
