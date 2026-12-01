import { describe, expect, it } from "vitest";

import { FLIP_PX, STRIP_SHOWN, TOP_PX, nextStripScroll, type StripScroll } from "./stripScroll";

const MAX = 2000;

function run(tops: number[], user = true, start: StripScroll = STRIP_SHOWN) {
  return tops.reduce((s, top) => nextStripScroll(s, top, MAX, user), start);
}

describe("nextStripScroll", () => {
  it("hides only after scrolling down FLIP_PX past the lowest point", () => {
    const at100 = { hidden: false, anchor: 100 };
    expect(run([100 + FLIP_PX - 1], true, at100).hidden).toBe(false);
    expect(run([100 + FLIP_PX], true, at100).hidden).toBe(true);
    expect(run([TOP_PX + 1, FLIP_PX - 1]).hidden).toBe(false);
    expect(run([TOP_PX + 1, FLIP_PX]).hidden).toBe(true);
    expect(run([300], false).hidden).toBe(false);
    expect(run([300, 120, 120 + FLIP_PX - 1], true, { hidden: false, anchor: 300 }).hidden).toBe(false);
  });

  it("shows again only after scrolling up FLIP_PX from the highest point", () => {
    const hidden = run([400]);
    expect(hidden.hidden).toBe(true);
    expect(run([600, 600 - FLIP_PX + 1], true, hidden).hidden).toBe(true);
    expect(run([600, 600 - FLIP_PX], true, hidden).hidden).toBe(false);
  });

  it("always shows near the top", () => {
    const hidden = run([100, 400]);
    expect(nextStripScroll(hidden, TOP_PX, MAX, true)).toEqual({ hidden: false, anchor: TOP_PX });
    expect(nextStripScroll(hidden, 0, MAX, false).hidden).toBe(false);
  });

  it("ignores rubber-band values outside 0..max", () => {
    const hidden = run([100, 400]);
    expect(nextStripScroll(hidden, -40, MAX, true)).toBe(hidden);
    expect(nextStripScroll(hidden, MAX + 60, MAX, true)).toBe(hidden);
    const atEnd = run([MAX - 100, MAX]);
    expect(atEnd).toEqual({ hidden: true, anchor: MAX });
    expect(run([MAX + 30, MAX + 10, MAX], true, atEnd)).toEqual(atEnd);
  });

  it("clamps a sub-pixel overshoot to max", () => {
    expect(nextStripScroll({ hidden: true, anchor: 500 }, MAX + 0.5, MAX, true)).toEqual({ hidden: true, anchor: MAX });
  });

  it("moves the anchor on a programmatic scroll without flipping", () => {
    expect(nextStripScroll(STRIP_SHOWN, 900, MAX, false)).toEqual({ hidden: false, anchor: 900 });
    const restored = run([900], false);
    expect(run([900 + FLIP_PX - 1], true, restored).hidden).toBe(false);
    expect(run([900 + FLIP_PX], true, restored).hidden).toBe(true);
  });
});
