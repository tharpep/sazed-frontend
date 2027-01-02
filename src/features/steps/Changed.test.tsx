// @vitest-environment happy-dom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { apiFetch, sazedUrl } from "@/api/client";
import { useSettingsStore } from "@/store/settingsStore";

import { Changed } from "./Changed";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const BASE = "http://sazed.invalid/base";
const SENTENCE = "The jar list now sorts by expiry date.";
const CHECKS = ["Open the jar list", "Add a jar with no date", "Sort it twice"];
const FIRST = {
  changed: SENTENCE,
  checks: CHECKS,
  before: "/work/w1/pictures/before?v=1",
  after: "/work/w1/pictures/after?v=2",
  at: "2030-06-01T00:00:00Z",
};
const SECOND = { ...FIRST, before: "/work/w2/pictures/before?v=1", after: "/work/w2/pictures/after?v=1" };
const BEFORE = `${BASE}${FIRST.before}`;
const AFTER = `${BASE}${FIRST.after}`;

let host: HTMLDivElement;
let root: Root;
const settings = useSettingsStore.getState();

beforeEach(() => {
  useSettingsStore.setState({ useBuildDefaults: false, apiBaseUrl: `${BASE}/`, apiKey: "" });
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
  useSettingsStore.setState(settings, true);
  vi.unstubAllGlobals();
});

type Result = Parameters<typeof Changed>[0]["result"];

const show = (result: Result) => act(() => root.render(<Changed result={result} />));
const pictures = (within: ParentNode = host) => [...within.querySelectorAll("img")];
const sources = (within: ParentNode = host) => pictures(within).map((img) => img.getAttribute("src"));
const switches = (within: ParentNode = host) =>
  [...within.querySelectorAll<HTMLElement>("button[aria-pressed]")].filter((b) => /^(Before|After)$/.test(b.textContent?.trim() ?? ""));
const pick = (word: string, within: ParentNode = host) => switches(within).find((b) => b.textContent?.trim() === word)!;
const pressed = (within: ParentNode = host) =>
  switches(within)
    .filter((b) => b.getAttribute("aria-pressed") === "true")
    .map((b) => b.textContent?.trim());
const press = (el: Element) => act(async () => (el as HTMLElement).click());
const breaks = (img: Element) => act(() => void img.dispatchEvent(new Event("error")));
const saying = (word: string) =>
  [...host.querySelectorAll("*")].filter((el) => el.children.length === 0 && el.textContent?.trim() === word);
const dialog = () => document.body.querySelector<HTMLElement>('[role="dialog"]');

describe("sazedUrl", () => {
  it("is the address apiFetch asks for the same path", async () => {
    const fetched = vi.fn(() => Promise.resolve(new Response(null, { status: 204 })));
    vi.stubGlobal("fetch", fetched);
    await apiFetch(FIRST.after);
    expect(sazedUrl(FIRST.after)).toBe(AFTER);
    expect(fetched).toHaveBeenCalledWith(sazedUrl(FIRST.after), expect.anything());
  });
});

describe("Changed", () => {
  it.each([null, "", "  \n "])("draws nothing when the sentence is %j, whatever else it holds", (changed) => {
    show({ ...FIRST, changed });
    expect(host.textContent).toBe("");
    expect(pictures()).toHaveLength(0);
  });

  it("draws a sentence alone, with no picture, switch or list", () => {
    show({ ...FIRST, checks: [], before: null, after: null });
    expect(host.textContent).toBe(SENTENCE);
    expect(pictures()).toHaveLength(0);
    expect(switches()).toHaveLength(0);
    expect(host.querySelector("ol")).toBeNull();
  });

  it("numbers the things to check, in order, under Check it", () => {
    show({ ...FIRST, before: null, after: null });
    expect(saying("Check it")).toHaveLength(1);
    const lines = [...host.querySelectorAll("ol li")].map((li) => li.textContent);
    expect(lines).toEqual(CHECKS.map((check, i) => `${i + 1}${check}`));
  });

  it("shows After first, and Before on a press of the switch", async () => {
    show(FIRST);
    expect(sources()).toEqual([AFTER]);
    expect(pressed()).toEqual(["After"]);
    await press(pick("Before"));
    expect(sources()).toEqual([BEFORE]);
    expect(pressed()).toEqual(["Before"]);
  });

  it("enlarges a pressed picture in a dialog that keeps the switch", async () => {
    show(FIRST);
    expect(dialog()).toBeNull();
    await press(pictures()[0].closest("button")!);
    expect(sources(dialog()!)).toEqual([AFTER]);
    await press(pick("Before", dialog()!));
    expect(sources(dialog()!)).toEqual([BEFORE]);
    expect(pressed(dialog()!)).toEqual(["Before"]);
  });

  describe("the enlarged picture and Back", () => {
    let pushed = 0;
    const pop = () => act(async () => void window.dispatchEvent(new Event("popstate")));
    const back = vi.fn(() => void window.dispatchEvent(new Event("popstate")));

    beforeEach(async () => {
      pushed = 0;
      back.mockClear();
      vi.spyOn(window.history, "pushState").mockImplementation(() => void pushed++);
      vi.spyOn(window.history, "back").mockImplementation(back);
      show(FIRST);
      await press(pictures()[0].closest("button")!);
    });
    afterEach(() => vi.restoreAllMocks());

    const gone = () => dialog() === null || dialog()!.hasAttribute("data-closed");

    it("adds one entry, and Back takes only the picture away", async () => {
      expect(pushed).toBe(1);
      await pop();
      expect(gone()).toBe(true);
      expect(back).not.toHaveBeenCalled();
      expect(saying(SENTENCE)).toHaveLength(1);
    });

    it("takes its entry back when closed by its button, once", async () => {
      const close = [...dialog()!.querySelectorAll("button")].find((b) => b.textContent === "Close")!;
      await act(async () => {
        close.click();
        close.click();
      });
      expect(gone()).toBe(true);
      expect(back).toHaveBeenCalledTimes(1);
    });

    it("takes its entry back when the last picture fails", async () => {
      await breaks(pictures(dialog()!)[0]);
      expect(back).not.toHaveBeenCalled();
      await breaks(pictures(dialog()!)[0]);
      expect(back).toHaveBeenCalledTimes(1);
      expect(gone()).toBe(true);
    });

    it("opens again after Back", async () => {
      await pop();
      await press(pictures()[0].closest("button")!);
      expect(gone()).toBe(false);
      expect(pushed).toBe(2);
    });

    it("lies under no live sheet: its backdrop is drawn above one", () => {
      expect(document.body.querySelector('[data-slot="dialog-overlay"]')?.className).toContain("z-60");
    });
  });

  it.each([
    ["Before", { after: null }, BEFORE],
    ["After", { before: null }, AFTER],
  ] as const)("shows a lone %s picture under its word, with no switch", (word, missing, src) => {
    show({ ...FIRST, ...missing });
    expect(sources()).toEqual([src]);
    expect(switches()).toHaveLength(0);
    const [label] = saying(word);
    expect(label.compareDocumentPosition(pictures()[0]) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it("takes a lone picture that fails to load away with its word, and keeps the rest", async () => {
    show({ ...FIRST, before: null });
    await breaks(pictures()[0]);
    expect(pictures()).toHaveLength(0);
    expect(saying("After")).toHaveLength(0);
    expect(saying(SENTENCE)).toHaveLength(1);
    expect(host.querySelectorAll("ol li")).toHaveLength(3);
  });

  it("takes the switch away with a picture of two that fails", async () => {
    show(FIRST);
    await breaks(pictures()[0]);
    expect(sources()).not.toContain(AFTER);
    expect(switches()).toHaveLength(0);
    expect(saying(SENTENCE)).toHaveLength(1);
  });

  it("starts the next result's pictures afresh, on After, after a switch or a failure", async () => {
    show(FIRST);
    await press(pick("Before"));
    show(SECOND);
    expect(sources()).toEqual([`${BASE}${SECOND.after}`]);
    await breaks(pictures()[0]);
    show(FIRST);
    expect(sources()).toEqual([AFTER]);
    expect(pressed()).toEqual(["After"]);
  });
});
