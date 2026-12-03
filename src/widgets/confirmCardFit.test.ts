// @vitest-environment happy-dom
import { act } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { clipLongText, mount, toggleLabels } from "./clampHarness";
import { ConfirmCard } from "./ConfirmCard";

const VALUE = "x".repeat(5000);
const LABEL = "A label that keeps going ".repeat(12);
const TITLE = "Send this email to everyone on the list? ".repeat(8);

let drawn: ReturnType<typeof mount>;

beforeEach(() => {
  clipLongText();
  drawn = mount(ConfirmCard, {
    tool: "send_email",
    title: TITLE,
    details: [
      { label: "Body", value: VALUE },
      { label: LABEL, value: "short" },
    ],
    onSend: () => {},
  });
});

afterEach(() => {
  drawn.unmount();
  vi.restoreAllMocks();
});

const host = () => drawn.host;

describe("ConfirmCard with long text", () => {
  it("clamps a 5,000-character value to six lines behind a Show full toggle, with Yes and No still drawn", () => {
    const value = [...host().querySelectorAll("dd div")].find((el) => el.textContent === VALUE)!;
    expect(value.className).toContain("line-clamp-6");
    expect(toggleLabels(host())).toEqual(["Show full", "Show full"]);
    expect([...host().querySelectorAll("button")].map((b) => b.textContent)).toEqual(expect.arrayContaining(["Yes", "No"]));
    const toggle = value.nextElementSibling!.querySelector("button")!;
    act(() => toggle.click());
    expect(value.className).not.toContain("line-clamp");
    expect(toggle.textContent).toBe("Show less");
  });

  it("draws no toggle under a value that fits", () => {
    const short = [...host().querySelectorAll("dd")].find((el) => el.textContent === "short")!;
    expect(short.querySelector("button")).toBeNull();
  });

  it("clamps the title to three lines behind its own toggle", () => {
    const title = [...host().querySelectorAll("div")].find((el) => el.textContent === TITLE && !el.children.length)!;
    expect(title.className).toContain("line-clamp-3");
    expect(title.nextElementSibling?.textContent).toBe("Show full");
  });

  it("clamps a long label to three lines and keeps the full text in its title", () => {
    const label = [...host().querySelectorAll("dt")].find((el) => el.getAttribute("title") === LABEL)!;
    expect(label.className).toContain("line-clamp-3");
    expect(label.textContent).toBe(LABEL);
  });
});
