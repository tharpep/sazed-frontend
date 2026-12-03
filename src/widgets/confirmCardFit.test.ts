// @vitest-environment happy-dom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { ConfirmCard } from "./ConfirmCard";

const VALUE = "x".repeat(5000);
const LABEL = "A label that keeps going ".repeat(12);
const TITLE = "Send this email to everyone on the list? ".repeat(8);
const isClamp = (el: Element) => /\bline-clamp-\d\b/.test(el.className);

let host: HTMLDivElement;
let root: Root;

beforeEach(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
  vi.spyOn(HTMLElement.prototype, "scrollHeight", "get").mockImplementation(function (this: HTMLElement) {
    return isClamp(this) ? 1000 : 0;
  });
  vi.spyOn(HTMLElement.prototype, "clientHeight", "get").mockImplementation(function (this: HTMLElement) {
    return isClamp(this) ? 120 : 0;
  });
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
  vi.restoreAllMocks();
});

function draw() {
  act(() =>
    root.render(
      createElement(ConfirmCard, {
        tool: "send_email",
        title: TITLE,
        details: [
          { label: "Body", value: VALUE },
          { label: LABEL, value: "short" },
        ],
        onSend: () => {},
      })
    )
  );
}

const toggles = () => [...host.querySelectorAll("button")].filter((b) => b.textContent?.startsWith("Show"));

describe("ConfirmCard with long text", () => {
  it("clamps a 5,000-character value to six lines behind a Show full toggle, with Yes and No still drawn", () => {
    draw();
    const value = [...host.querySelectorAll("dd div")].find((el) => el.textContent === VALUE)!;
    expect(value.className).toContain("line-clamp-6");
    expect(toggles().map((b) => b.textContent)).toEqual(["Show full", "Show full", "Show full"]);
    expect([...host.querySelectorAll("button")].map((b) => b.textContent)).toEqual(expect.arrayContaining(["Yes", "No"]));
    act(() => toggles()[1].click());
    expect(value.className).not.toContain("line-clamp");
    expect(toggles()[1].textContent).toBe("Show less");
  });

  it("clamps the title to three lines", () => {
    draw();
    const title = [...host.querySelectorAll("div")].find((el) => el.textContent === TITLE && !el.children.length)!;
    expect(title.className).toContain("line-clamp-3");
  });

  it("clamps a long label to three lines and keeps the full text in its title", () => {
    draw();
    const label = [...host.querySelectorAll("dt")].find((el) => el.getAttribute("title") === LABEL)!;
    expect(label.className).toContain("line-clamp-3");
    expect(label.textContent).toBe(LABEL);
  });
});
