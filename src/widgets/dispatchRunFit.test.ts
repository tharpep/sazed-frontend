// @vitest-environment happy-dom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import * as samples from "@/mock/dispatchSamples";

import { DispatchRunWidget, HEIGHT_CAP } from "./DispatchRunWidget";

const ROW = ".border-t.py-1\\.5";
const isFrame = (el: Element) => el.classList.contains("rounded-xl");
const isClamp = (el: Element) => /\bline-clamp-\d\b/.test(el.className);

let host: HTMLDivElement;
let root: Root;

beforeEach(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
  vi.restoreAllMocks();
});

function draw(view: Parameters<typeof DispatchRunWidget>[0]) {
  act(() => root.render(createElement(DispatchRunWidget, view)));
  return host.querySelectorAll(ROW).length;
}

/** Each task row the card draws adds 40 px to a 360 px card, so two rows pass the cap and one fits. */
function cardHeightFromRows() {
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function (this: HTMLElement) {
    const height = isFrame(this) ? 360 + 40 * this.querySelectorAll(ROW).length : 0;
    return { x: 0, y: 0, top: 0, left: 0, right: 400, bottom: height, width: 400, height, toJSON: () => ({}) } as DOMRect;
  });
}

/** The question's text box reports more text than its clamp shows. */
function questionOverflows() {
  vi.spyOn(HTMLElement.prototype, "scrollHeight", "get").mockImplementation(function (this: HTMLElement) {
    return isClamp(this) ? 1000 : 0;
  });
  vi.spyOn(HTMLElement.prototype, "clientHeight", "get").mockImplementation(function (this: HTMLElement) {
    return isClamp(this) ? 120 : 0;
  });
}

describe("Dispatch run card in a DOM", () => {
  it("sheds a row once the drawn card measures past the cap", () => {
    cardHeightFromRows();
    expect(360 + 40 * 2).toBeGreaterThan(HEIGHT_CAP);
    expect(draw(samples.dispatchOversized)).toBe(1);
    expect(host.textContent).toContain("9 more working or failed");
  });

  it("drops every task row while the question is clamped", () => {
    questionOverflows();
    expect(draw(samples.dispatchRunning)).toBe(0);
    expect(host.textContent).toContain("Show full question");
    expect(host.textContent).toContain("+2 working or failed");
  });
});
