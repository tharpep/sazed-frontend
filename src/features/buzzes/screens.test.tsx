// @vitest-environment happy-dom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { Buzz, Buzzes, BuzzKind } from "@/api/buzzes";
import { ApiError, apiFetch } from "@/api/client";

import { followOpenLink } from "@/nav/openLink";

import { BuzzesPage } from "./BuzzesPage";
import { clock } from "./clock";
import { ruleText } from "./rule";

vi.mock("@/api/client", async (original) => ({ ...(await original<typeof import("@/api/client")>()), apiFetch: vi.fn() }));
vi.mock("@/nav/openLink", () => ({ followOpenLink: vi.fn() }));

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
const follow = vi.mocked(followOpenLink);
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
const sent = (method: string) => api.mock.calls.filter(([, init]) => init?.method === method).map(([path, init]) => [path, init?.body ? JSON.parse(init.body as string) : null]);
const show = async (first: Buzzes) => {
  api.mockResolvedValue(first);
  act(() => root.render(<BuzzesPage />));
  await wait(300);
};

beforeEach(() => {
  vi.useFakeTimers({ now: new Date("2026-12-29T20:00:00-05:00") });
  follow.mockReset().mockResolvedValue(false);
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

describe("when it was", () => {
  const now = new Date(2026, 11, 29, 20, 0);
  it.each([
    [new Date(2026, 11, 29, 3, 5), "03:05"],
    [new Date(2026, 11, 28, 23, 50), "Yesterday 23:50"],
    [new Date(2026, 11, 26, 9, 0), "Sat 09:00"],
    [new Date(2026, 11, 22, 21, 0), "22 Dec 21:00"],
  ])("%s reads as %s", (at, text) => {
    expect(clock(at.toISOString(), now)).toBe(text);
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

  it("says so when it can't be saved", async () => {
    await show(all());
    api.mockRejectedValue(new ApiError("no", 422));
    await press("Should buzz: Notes");
    expect(words()).toContain("That didn't save");
  });

  it("keeps saying a change was refused until the next tap", async () => {
    await show(all());
    api.mockRejectedValueOnce(new ApiError("no", 422));
    await press("Should buzz: Notes");
    await wait(61_000);
    expect(words()).toContain("That didn't save");
    await press("Should buzz: Notes");
    expect(words()).not.toContain("That didn't save");
  });

  it("names the row and the state it showed, so a stale tap can't do something else", async () => {
    await show(all());
    await press("Should buzz: Notes");
    expect(sent("POST")).toEqual([["/buzzes/h/correct", { state: "held" }]]);
  });

  it.each([404, 409])("loads again when the row had already changed (%i)", async (status) => {
    await show(all());
    api.mockRejectedValueOnce(new ApiError("no", status));
    api.mockResolvedValue(all({ held: [row("h", "Notes", { can_correct: false })] }));
    await press("Should buzz: Notes");
    expect(words()).toContain("This had already changed.");
    expect(words()).not.toContain("Try it again");
    expect(button("Should buzz: Notes")).toBeUndefined();
  });

  it("ignores the second half of a double tap that lands on Undo", async () => {
    await show(all());
    api.mockResolvedValue(all({ held: [row("h", "Notes", { corrected: "Buzzes every time." })] }));
    act(() => button("Should buzz: Notes").click());
    await wait(100);
    act(() => button("Undo: Notes").click());
    await wait(300);
    expect(sent("DELETE")).toEqual([]);
    await wait(600);
    await press("Undo: Notes");
    expect(sent("DELETE")).toEqual([["/buzzes/h/correct", null]]);
  });

  it("loads again before it speaks when the answer is lost", async () => {
    await show(all());
    api.mockRejectedValueOnce(new TypeError("Failed to fetch"));
    await press("Should buzz: Notes");
    expect(words()).toContain("This is how it stands now.");
    expect(words()).not.toContain("didn't save");
  });

  it("is not offered on a line that fixed itself", async () => {
    await show(all({ held: [row("h", "Notes", { can_correct: false })] }));
    expect(words()).toContain("Notes");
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

  it("stays quiet for good when left muted", async () => {
    await show(MUTED);
    api.mockResolvedValue(all({ kinds: [DOWN, { ...DEPLOY, on: false }] }));
    await press("Leave muted: A deploy failed");
    expect(sent("PATCH")).toEqual([["/buzzes/kinds/deploy", { on: false }]]);
    expect(words()).toContain("Held back for good");
  });

  it("still says it buzzes again when Undo fails", async () => {
    await show(MUTED);
    api.mockResolvedValue(all());
    await press("Buzz again: A deploy failed");
    await wait(600);
    api.mockRejectedValue(new ApiError("no", 422));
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
    await show(all({ quiet_until: "07:00", waiting: [row("w1", "One", { state: "waiting" }), row("w2", "Two", { state: "waiting", corrected: "This one won't buzz at 07:00." })] }));
    expect(words()).toContain("Will buzz at 07:001");
  });

  it("stops promising 07:00 once the morning has come", async () => {
    await show(all({ waiting: [row("w1", "One", { state: "waiting" })] }));
    expect(words()).toContain("Waiting to be sent");
    expect(words()).not.toContain("Will buzz at 07:00");
  });

  it("still gives the text of a line whose item can't be opened", async () => {
    await show(all({ held: [row("h", "Notes", { open: "job:1", message: "Exit code 1" })] }));
    await tapRow("Notes");
    expect(words()).toContain("It's gone");
    expect(words()).toContain("Exit code 1");
    expect(sent("POST")).toEqual([["/buzzes/h/opened", null]]);
  });

  it("does not open a link nobody tapped, or count a line that showed nothing", async () => {
    const open = vi.spyOn(window, "open").mockReturnValue(null);
    open.mockClear();
    await show(all({ held: [row("h", "Notes", { open: "job:1", url: "/api/buzzes/h/go" })] }));
    await tapRow("Notes");
    expect(words()).toContain("It's gone");
    expect(open).not.toHaveBeenCalled();
    expect(sent("POST")).toEqual([]);
  });

  it("opens a line's screen and tells Sazed", async () => {
    follow.mockImplementation(async (_, stillWanted) => (stillWanted?.(), true));
    await show(all({ held: [row("h", "Notes", { open: "job:1" })] }));
    await tapRow("Notes");
    expect(follow.mock.calls[0][0]).toEqual({ kind: "job", id: "1" });
    expect(words()).not.toContain("It's gone");
    expect(sent("POST")).toEqual([["/buzzes/h/opened", null]]);
  });

  it("gives up on a screen that takes too long, and no longer wants it", async () => {
    let wanted: (() => boolean) | undefined;
    follow.mockImplementation((_, stillWanted) => ((wanted = stillWanted), new Promise(() => {})));
    await show(all({ held: [row("h", "Notes", { open: "job:1" })] }));
    await tapRow("Notes");
    expect(words()).toContain("Opening");
    await tapRow("Notes");
    expect(follow).toHaveBeenCalledTimes(1);
    await wait(15_000);
    expect(words()).toContain("It's gone");
    expect(wanted?.()).toBe(false);
  });

  it("does not promise 07:00 for a kind that may buzz at night", async () => {
    const waiting = [row("w1", "One", { state: "waiting", kind: "down" }), row("w2", "Two", { state: "waiting" })];
    await show(all({ quiet_until: "07:00", waiting }));
    expect(words()).toContain("Will buzz at 07:001");
    expect(words()).toContain("Waiting to be sent1");
  });

  it("lets a long title be read in full when there is no text", async () => {
    const title = "A very long title ".repeat(8);
    await show(all({ held: [row("h", title)] }));
    expect(document.querySelectorAll(".line-clamp-2")).toHaveLength(1);
    await tapRow(title);
    expect(document.querySelectorAll(".line-clamp-2")).toHaveLength(0);
  });

  it("tells Sazed a line was opened", async () => {
    await show(all({ held: [row("h", "Notes", { message: "Exit code 1" })] }));
    await tapRow("Notes");
    expect(sent("POST")).toEqual([["/buzzes/h/opened", null]]);
  });

  it("opens a line's link and shows its text when it has no screen of its own", async () => {
    const open = vi.spyOn(window, "open").mockReturnValue(null);
    await show(all({ held: [row("h", "Notes", { url: "/api/buzzes/h/go", message: "Two pages" })] }));
    await tapRow("Notes");
    expect(open).toHaveBeenCalledWith("/api/buzzes/h/go", "_blank", "noopener,noreferrer");
    expect(words()).toContain("Two pages");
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

describe("a kind's settings", () => {
  const openKind = async () => {
    await show(all());
    act(() => [...document.querySelectorAll("button")].filter((b) => b.textContent?.includes("A deploy failed")).pop()!.click());
    await wait(300);
  };
  const choice = (name: string) => [...document.querySelectorAll<HTMLElement>("[role=radio], [aria-disabled] button")].find((b) => b.textContent === name)!;

  it("sends only what was changed, once", async () => {
    await openKind();
    act(() => choice("Buzz me").click());
    await wait(300);
    expect(sent("PATCH")).toEqual([]);
    act(() => choice("Hold it back").click());
    await wait(300);
    expect(sent("PATCH")).toEqual([["/buzzes/kinds/deploy", { on: false }]]);
  });

  it("can't be changed again while it saves, and says so", async () => {
    await openKind();
    api.mockReturnValue(new Promise(() => {}));
    act(() => choice("Hold it back").click());
    await wait(300);
    expect(words()).toContain("Saving");
    act(() => choice("Buzz anyway").click());
    await wait(300);
    expect(sent("PATCH")).toHaveLength(1);
  });
});
