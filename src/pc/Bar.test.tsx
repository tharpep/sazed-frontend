// @vitest-environment happy-dom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

import { Bar } from "./Bar";
import type { Ask, Report, Turn, View } from "./bridge";
import { headline } from "./words";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const finding = (id: string, level: "fix" | "look" = "fix") => ({ id, level, title: `T ${id}`, detail: `D ${id}`, means: `M ${id}`, next: `N ${id}` });
const REPORT: Report = { findings: [finding("a"), finding("b", "look")], passed: [], unchecked: [] };
const home: View = { routines: [{ id: "health", name: "Check my PC", does: "Crashes" }], sazed: "ready", work: null, talk: [] };
const done: View = { ...home, work: { state: "done", id: "health", at: "Jan 1, 2:14 pm", report: REPORT } };
const running: View = { ...home, work: { state: "running", id: "health" } };

const turn = (asked: string, said: string, state: Turn["state"] = "done", why = ""): Turn => ({ asked, said, state, why });
const talking = (...talk: Turn[]): View => ({ ...home, talk });

let box: HTMLElement;
let root: Root;
const ask = vi.fn<(a: Ask) => void>();
const asked = () => ask.mock.calls.map(([a]) => a).filter((a) => a.do !== "size");
const draw = (view: View) => act(async () => root.render(<Bar view={view} ask={ask} />));
const click = (name: string) => act(async () => [...box.querySelectorAll("button")].find((b) => b.textContent?.trim() === name)!.click());
const field = () => box.querySelector("input")!;
const press = (key: string) => act(async () => void field().dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true })));
const type = (text: string) =>
  act(async () => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(field(), text);
    field().dispatchEvent(new Event("input", { bubbles: true }));
  });

beforeEach(() => {
  ask.mockClear();
  box = document.body.appendChild(document.createElement("div"));
  root = createRoot(box);
});
afterEach(async () => {
  await act(async () => root.unmount());
  box.remove();
});

it("runs the picked routine with Enter and then shows its work", async () => {
  await draw(home);
  await press("Enter");
  expect(asked()).toEqual([{ do: "run", id: "health" }]);
  await draw(running);
  expect(box.textContent).toContain("Reading crashes");
});

it("goes back to a running check without starting a second one", async () => {
  await draw(running);
  expect(box.textContent).toContain("Still checking");
  await press("Enter");
  expect(box.textContent).toContain("Reading crashes");
  await type("check");
  await press("Enter");
  expect(asked()).toEqual([]);
});

it("moves through the findings with the arrows and unfolds one with Enter", async () => {
  await draw(done);
  expect(box.textContent).toContain("1 thing to fix, 1 to look at. Checked Jan 1, 2:14 pm");
  await press("Enter");
  await press("ArrowDown");
  await press("Enter");
  expect(box.textContent).toContain("M b D b");
  expect(box.textContent).not.toContain("M a D a");
  await press("Enter");
  expect(box.textContent).not.toContain("M b D b");
});

it("asks what was typed when no routine has that name", async () => {
  await draw(done);
  await type(" What is a mutex? ");
  expect(box.textContent).not.toContain("Check my PC");
  await press("Enter");
  expect(asked()).toEqual([{ do: "ask", text: "What is a mutex?", more: false }]);
  await draw(talking(turn("What is a mutex?", "", "starting")));
  expect(box.textContent).toContain("Starting the local model");
});

it("offers the routine first and the question second while a name is typed", async () => {
  await draw(home);
  await type("check");
  await press("ArrowDown");
  await press("Enter");
  expect(asked()).toEqual([{ do: "ask", text: "check", more: false }]);
});

it("keeps the answer on screen while a follow-up is typed, and sends it only once the answer is done", async () => {
  await draw(talking(turn("one", "First", "thinking")));
  await press("Enter");
  await type("check");
  expect(box.textContent).toContain("First");
  await press("Enter");
  expect(asked()).toEqual([]);
  await draw(talking(turn("one", "First")));
  await press("Enter");
  expect(asked()).toEqual([{ do: "ask", text: "check", more: true }]);
  expect(field().value).toBe("");
});

it("stops an answer, tries a failed one again with Enter, and starts over", async () => {
  await draw(talking(turn("one", "", "thinking")));
  await press("Enter");
  await click("New question");
  expect(box.textContent).toContain("Check my PC");
  await type("");
  await press("Enter");
  await click("Stop");
  await draw(talking(turn("one", "", "failed", "No model")));
  expect(box.textContent).toContain("No model");
  await press("Enter");
  expect(asked()).toEqual([{ do: "hush" }, { do: "ask", text: "one", more: true }]);
  await draw(talking(turn("one", "First")));
  await click("New question");
  expect(box.textContent).toContain('Back to "one"');
});

it("shows the question at once, so a second Enter starts nothing", async () => {
  await draw(talking(turn("old", "Old answer")));
  await type("new");
  await press("Enter");
  expect(box.textContent).toContain("Thinking");
  expect(box.textContent).not.toContain("Old answer");
  await press("Enter");
  expect(asked()).toEqual([{ do: "ask", text: "new", more: false }]);
});

it("follows a growing answer until the arrows or the wheel move it", async () => {
  const followed = vi.spyOn(Element.prototype, "scrollIntoView").mockImplementation(() => {});
  const grow = (said: string) => draw(talking(turn("one", said, "thinking")));
  await grow("a");
  await press("Enter");
  followed.mockClear();
  await grow("a b");
  expect(followed).toHaveBeenCalledTimes(1);
  await press("ArrowDown");
  await grow("a b c");
  expect(followed).toHaveBeenCalledTimes(1);
  await draw(talking(turn("one", "a b c"), turn("two", "", "thinking")));
  expect(followed).toHaveBeenCalledTimes(2);
  await act(async () => void box.querySelector(".overflow-y-auto")!.dispatchEvent(new WheelEvent("wheel", { bubbles: true })));
  await draw(talking(turn("one", "a b c"), turn("two", "d", "thinking")));
  expect(followed).toHaveBeenCalledTimes(2);
  followed.mockRestore();
});

it("says how each answer ended", async () => {
  const ends: [Turn, string, string][] = [
    [turn("one", "First"), "Answered", "It can be wrong"],
    [turn("one", "First", "cut"), "Answered", "got too long"],
    [turn("one", "", "stopped"), "Stopped", "Runs on this PC"],
    [turn("one", "First", "failed", "W"), "The answer broke off", "W"],
    [turn("one", "", "failed", "W"), "No answer this time", "W"],
  ];
  await draw(talking(ends[0][0]));
  await press("Enter");
  for (const [end, news, words] of ends) {
    await draw(talking(end));
    expect(box.querySelector('[role="status"]')!.textContent).toBe(news);
    expect(box.textContent).toContain(words);
  }
});

it("refuses a question that is too long and says so", async () => {
  await draw(home);
  await type("a".repeat(4001));
  await press("Enter");
  expect(box.textContent).toContain("Keep it under 4,000 characters");
  expect(asked()).toEqual([]);
});

it("shows an answer's text as text: no link, no picture, no page code", async () => {
  await draw(talking(turn("one", "[here](https://a.example/x) www.b.example me@c.example ![cat](https://a.example/c.png) <b>bold</b>\n\n```\ndir\n```")));
  await press("Enter");
  expect(box.querySelector("a, img, b")).toBeNull();
  expect(box.textContent).toContain("here (https://a.example/x) www.b.example me@c.example");
  const copy = vi.spyOn(navigator.clipboard, "writeText").mockResolvedValue();
  await click("Copy");
  expect(copy).toHaveBeenCalledWith("dir");
  copy.mockRestore();
});

it("keeps the result on screen when only a space is typed", async () => {
  await draw(done);
  await press("Enter");
  await type(" ");
  expect(box.textContent).toContain("T a");
  await press("Enter");
  expect(asked()).toEqual([]);
});

it("scrolls to a finding only once the pick moves", async () => {
  const scrolled = vi.spyOn(Element.prototype, "scrollIntoView").mockImplementation(() => {});
  await draw(done);
  await press("Enter");
  expect(scrolled).not.toHaveBeenCalled();
  await press("ArrowDown");
  expect(scrolled).toHaveBeenCalledTimes(1);
  await type(" ");
  await press("Enter");
  expect(box.textContent).toContain("M b D b");
  scrolled.mockRestore();
});

it("still takes the arrows, Enter and Escape when nothing has the focus", async () => {
  await draw(done);
  await press("Enter");
  const body = (key: string) => act(async () => void document.body.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true })));
  field().blur();
  await body("ArrowDown");
  expect(document.activeElement).toBe(field());
  field().blur();
  await body("Enter");
  expect(box.textContent).toContain("M b D b");
  await body("Escape");
  expect(asked()).toEqual([{ do: "hide" }]);
});

it("leaves Enter on a focused button to that button", async () => {
  await draw(running);
  await press("Enter");
  const stop = [...box.querySelectorAll("button")].find((b) => b.textContent === "Stop")!;
  await act(async () => void stop.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true })));
  expect(asked()).toEqual([]);
  await act(async () => stop.click());
  expect(asked()).toEqual([{ do: "stop" }]);
});

it("starts a new check with the first row picked and everything folded", async () => {
  await draw(done);
  await press("Enter");
  await press("ArrowDown");
  await press("Enter");
  const again = [...box.querySelectorAll("button")].find((b) => b.textContent?.includes("Check again"))!;
  await act(async () => again.click());
  expect(asked()).toEqual([{ do: "run", id: "health" }]);
  await draw(running);
  await draw(done);
  expect(box.textContent).not.toContain("M b D b");
  await press("Enter");
  expect(box.textContent).toContain("M a D a");
});

it("hides with Escape", async () => {
  await draw(home);
  await press("Escape");
  expect(asked()).toEqual([{ do: "hide" }]);
});

it("counts the findings and never calls an incomplete check clear", () => {
  expect(headline(REPORT)).toBe("1 thing to fix, 1 to look at");
  expect(headline({ ...REPORT, findings: [] })).toBe("Nothing needs fixing");
  expect(headline({ ...REPORT, findings: [], unchecked: [{ check: "c", reason: "r" }] })).toBe("Nothing to fix in what could be checked");
});
