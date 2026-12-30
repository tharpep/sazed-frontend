// @vitest-environment happy-dom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { Buzz, Buzzes, BuzzKind } from "@/api/buzzes";
import { ApiError, apiFetch } from "@/api/client";

import { BuzzesPage } from "./BuzzesPage";
import { ruleText } from "./rule";

vi.mock("@/api/client", async (original) => ({ ...(await original<typeof import("@/api/client")>()), apiFetch: vi.fn() }));
vi.mock("@/nav/openLink", () => ({ followOpenLink: vi.fn(async () => false) }));

const kind = (id: string, name: string, over: Partial<BuzzKind> = {}): BuzzKind => ({
  id,
  name,
  group: "broke",
  on: true,
  when: "Every time",
  muted_at: null,
  repeats: null,
  at_night: false,
  can_mute: false,
  ...over,
});
const row = (id: string, title: string, over: Partial<Buzz> = {}): Buzz => ({
  id,
  at: "2026-12-29T15:00:00-05:00",
  title,
  why: "Something broke",
  kind: "deploy",
  times: 1,
  state: "held",
  open: null,
  url: null,
  message: "",
  corrected: null,
  can_correct: true,
  ...over,
});
const DOWN = kind("down", "A service is down", { at_night: true });
const DEPLOY = kind("deploy", "A deploy failed", { can_mute: true });
const all = (over: Partial<Buzzes> = {}): Buzzes => ({ quiet_until: null, waiting: [], held: [row("h", "Notes")], buzzed: [], kinds: [DOWN, DEPLOY], ...over });
const MUTED = all({ kinds: [DOWN, { ...DEPLOY, on: false, muted_at: "2026-12-29T09:00:00-05:00" }] });

let root: Root;
const api = vi.mocked(apiFetch);
const wait = (ms: number) => act(async () => void (await vi.advanceTimersByTimeAsync(ms)));
const words = () => document.body.textContent ?? "";
const button = (name: string) => [...document.querySelectorAll("button")].find((b) => (b.getAttribute("aria-label") ?? b.textContent) === name)!;
const press = async (name: string) => {
  act(() => button(name).click());
  await wait(300);
};
const tapRow = async (title: string) => {
  act(() => [...document.querySelectorAll("button")].find((b) => b.textContent?.includes(title) && !b.getAttribute("aria-label"))!.click());
  await wait(300);
};
const show = async (first: Buzzes) => {
  api.mockResolvedValue(first);
  act(() => root.render(<BuzzesPage />));
  await wait(300);
};

beforeEach(() => {
  vi.useFakeTimers({ now: new Date("2026-12-29T20:00:00-05:00") });
  document.body.innerHTML = "<div></div>";
  root = createRoot(document.body.firstElementChild!);
});
afterEach(() => {
  act(() => root.unmount());
  api.mockReset();
  vi.useRealTimers();
});

describe("the rule in words", () => {
  it("names what gets through at night", () => {
    expect(ruleText([DOWN, DEPLOY])).toContain('only "A service is down" gets through');
  });

  it("never claims an outage buzzes once it is off", () => {
    const text = ruleText([{ ...DOWN, on: false }, DEPLOY]);
    expect(text).toContain('except for "A service is down"');
    expect(text).toContain("everything waits for 07:00");
  });
});

describe("a correction", () => {
  it("shows what Sazed says changed, and Undo", async () => {
    await show(all());
    api.mockResolvedValue(all({ held: [row("h", "Notes", { corrected: '"A deploy failed" now buzzes every time.' })] }));
    await press("Should buzz: Notes");
    expect(words()).toContain("now buzzes every time");
    expect(button("Undo: Notes")).toBeTruthy();
  });

  it("says so when Sazed refuses it", async () => {
    await show(all());
    api.mockRejectedValue(new ApiError("no", 409));
    await press("Should buzz: Notes");
    expect(words()).toContain("That didn't save");
  });

  it("loads again before it speaks when the answer is lost", async () => {
    await show(all());
    api.mockRejectedValueOnce(new TypeError("Failed to fetch"));
    await press("Should buzz: Notes");
    expect(words()).toContain("Sazed was slow to answer");
    expect(words()).not.toContain("didn't save");
  });

  it("is not offered on a line that fixed itself", async () => {
    await show(all({ held: [row("h", "Notes", { can_correct: false })] }));
    expect(button("Should buzz: Notes")).toBeUndefined();
  });

  it("sends one change for a double tap", async () => {
    await show(all());
    act(() => {
      button("Should buzz: Notes").click();
      button("Should buzz: Notes").click();
    });
    await wait(300);
    expect(api.mock.calls.filter(([, init]) => init?.method === "POST")).toHaveLength(1);
  });
});

describe("a kind that muted itself", () => {
  it("keeps its card, with the result and Undo, after an answer", async () => {
    await show(MUTED);
    api.mockResolvedValue(all());
    await press("Buzz again: A deploy failed");
    expect(words()).toContain("Buzzes again from now on");
    expect(button("Undo: A deploy failed")).toBeTruthy();
  });

  it("still says it is muted when Undo fails", async () => {
    await show(MUTED);
    api.mockResolvedValue(all());
    await press("Buzz again: A deploy failed");
    api.mockRejectedValue(new ApiError("no", 409));
    await press("Undo: A deploy failed");
    expect(words()).toContain("Buzzes again from now on");
    expect(words()).toContain("That didn't save");
  });
});

describe("the page", () => {
  it("keeps the last good list when a refresh fails", async () => {
    await show(all());
    api.mockRejectedValue(new TypeError("Failed to fetch"));
    await wait(61_000);
    expect(words()).toContain("Notes");
    expect(words()).toContain("Sazed didn't answer. This is from");
  });

  it("does not count a night message already seen", async () => {
    await show(all({ waiting: [row("w1", "One", { state: "waiting" }), row("w2", "Two", { state: "waiting", corrected: "This one won't buzz at 07:00." })] }));
    expect(words()).toContain("Will buzz at 07:001");
  });

  it("says so when a line's item can't be opened", async () => {
    await show(all({ held: [row("h", "Notes", { open: "job:1" })] }));
    await tapRow("Notes");
    expect(words()).toContain("It's gone");
  });

  it("opens a line's link when it has no screen of its own", async () => {
    const open = vi.spyOn(window, "open").mockReturnValue(null);
    await show(all({ held: [row("h", "Notes", { url: "/api/buzzes/h/go", message: "Two pages" })] }));
    await tapRow("Notes");
    expect(open).toHaveBeenCalledWith("/api/buzzes/h/go", "_blank", "noopener,noreferrer");
    expect(words()).not.toContain("Two pages");
  });

  it("unfolds and folds the text of a line with nothing to open", async () => {
    await show(all({ held: [row("h", "Notes", { message: "The library closes at 20:00" })] }));
    expect(words()).not.toContain("The library closes");
    await tapRow("Notes");
    expect(words()).toContain("The library closes at 20:00");
    await tapRow("Notes");
    expect(words()).not.toContain("The library closes");
  });
});
