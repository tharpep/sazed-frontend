// @vitest-environment happy-dom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import type { Mark, Place, Step, Trail } from "./model";
import { TrailLine, TrailMap } from "./Trail";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let host: HTMLDivElement;
let root: Root;

beforeEach(() => {
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
});

const many = (n: number, place: Place, mark: Mark = "done", words?: string) => Array.from({ length: n }, () => ({ place, mark, words }));

const steps = (...groups: ReturnType<typeof many>[]): Step[] =>
  groups.flat().map((s, i) => ({ id: `s${i}`, place: s.place, mark: s.mark, words: s.words ?? `Step ${i + 1}`, at: "2030-06-01T00:00:00Z" }));

const show = (ui: React.ReactNode) => act(() => root.render(ui));
const map = (of: Step[], state: Trail["state"] = "done") => show(<TrailMap run={{ steps: of, state }} />);
const line = (of: Step[]) => show(<TrailLine run={{ steps: of, state: "done" }} />);

const marks = () => [...host.querySelectorAll<HTMLElement>('[role="img"] i')].filter((i) => !i.querySelector("i"));
const name = () => host.querySelector('[role="img"]')?.getAttribute("aria-label");
const boxes = () => [...host.querySelectorAll<HTMLButtonElement>("button[aria-expanded]")];
const opened = () => boxes().map((b) => b.getAttribute("aria-expanded"));
const lines = () => [...host.querySelectorAll("li")].map((li) => li.textContent ?? "");
const tap = (el: Element) => act(() => void el.dispatchEvent(new MouseEvent("click", { bubbles: true })));

describe("TrailLine", () => {
  it("draws one square a step up to 32 steps, the failed one in the error colour", () => {
    line(steps(many(20, "look"), many(1, "run", "failed"), many(11, "change")));
    expect(name()).toBe("32 steps");
    expect(marks()).toHaveLength(32);
    expect(marks().filter((m) => m.classList.contains("bg-err"))).toHaveLength(1);
  });

  it("draws one bar a block past 32 steps, each as long as its share", () => {
    line(steps(many(20, "look"), many(3, "run", "failed"), many(10, "change")));
    expect(name()).toBe("33 steps");
    expect(marks().map((m) => m.style.flexGrow)).toEqual(["20", "3", "10"]);
    expect(marks().map((m) => m.classList.contains("bg-err"))).toEqual([false, true, false]);
  });

  it("says one step in the singular", () => {
    line(steps(many(1, "run")));
    expect(name()).toBe("1 step");
    expect(marks()).toHaveLength(1);
  });
});

describe("TrailMap", () => {
  it("draws nothing for no steps", () => {
    map([]);
    expect(host.innerHTML).toBe("");
  });

  it("draws six steps or fewer as plain lines, with no boxes to open", () => {
    map(steps(many(3, "look"), many(3, "run")));
    expect(lines()).toHaveLength(6);
    expect(boxes()).toHaveLength(0);
    expect(host.querySelectorAll("button")).toHaveLength(0);
  });

  it("draws seven steps as boxes", () => {
    map(steps(many(4, "look"), many(3, "run")));
    expect(boxes().map((b) => b.textContent)).toEqual([expect.stringContaining("Read files"), expect.stringContaining("Ran commands")]);
  });

  it("opens the box going on now", () => {
    map(steps(many(4, "look"), many(2, "change"), many(1, "run", "now")), "working");
    expect(opened()).toEqual(["false", "false", "true"]);
    expect(lines()).toEqual([expect.stringContaining("Step 7")]);
    expect(lines()[0]).toContain("now");
  });

  it("opens the box the run failed in", () => {
    map(steps(many(4, "look"), many(2, "change"), many(1, "run", "failed")), "failed");
    expect(opened()).toEqual(["false", "false", "true"]);
    expect(boxes()[2].textContent).toContain("1 didn't work");
    expect(boxes()[2].textContent).not.toContain("then it went on");
  });

  it("opens no box on a finished run, and says a failure in the middle was got past", () => {
    map(steps(many(3, "look"), many(1, "run", "failed"), many(3, "change")));
    expect(opened()).toEqual(["false", "false", "false"]);
    expect(lines()).toEqual([]);
    expect(boxes()[1].textContent).toContain("1 didn't work, then it went on");
  });

  it("does not claim the run went on past a failure when the run failed", () => {
    map(steps(many(1, "look", "failed"), many(6, "change")), "failed");
    expect(boxes()[0].textContent).toContain("1 didn't work");
    expect(boxes()[0].textContent).not.toContain("then it went on");
  });

  it("keeps one box open at a time, and closes it on a second tap", () => {
    map(steps(many(4, "look"), many(3, "run", "done")));
    tap(boxes()[0]);
    expect(opened()).toEqual(["true", "false"]);
    expect(lines()).toHaveLength(4);
    tap(boxes()[1]);
    expect(opened()).toEqual(["false", "true"]);
    expect(lines()).toHaveLength(3);
    tap(boxes()[1]);
    expect(opened()).toEqual(["false", "false"]);
    expect(lines()).toEqual([]);
  });

  it("keeps the picked box open when its oldest step is dropped, and falls back to the live box when all are", () => {
    const all = steps(many(5, "look"), many(4, "run"), many(2, "web", "now"));
    map(all, "working");
    tap(boxes()[0]);
    map(all.slice(1), "working");
    expect(opened()).toEqual(["true", "false", "false"]);
    map(all.slice(5), "working");
    expect(opened()).toEqual([]);
    expect(lines()).toHaveLength(6);
  });

  it("says in words that a step without a reason failed", () => {
    map(steps(many(1, "run", "failed")), "done");
    expect(lines()[0]).toContain("Didn't work");
  });

  it("folds all but the last five lines of a long box behind a count, oldest first", () => {
    map(steps(many(8, "run", "done")));
    tap(boxes()[0]);
    expect(lines().map((l) => l.match(/Step \d/)![0])).toEqual(["Step 4", "Step 5", "Step 6", "Step 7", "Step 8"]);
    const more = [...host.querySelectorAll("button")].find((b) => b.textContent === "3 earlier steps")!;
    tap(more);
    expect(lines()).toHaveLength(8);
    expect(lines()[0]).toContain("Step 1");
  });

  it("writes a repeated step once with its count", () => {
    map(steps(many(3, "run", "done", "Ran pytest"), many(1, "run", "done", "Ran ruff")));
    expect(lines()).toEqual([expect.stringContaining("Ran pytest 3 times"), expect.stringContaining("Ran ruff")]);
  });
});
