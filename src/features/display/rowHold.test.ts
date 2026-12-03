// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { createHold, HOLD_MS, swallowNextClick } from "./rowHold";

describe("swallowNextClick", () => {
  it("drops the release's click and lets the next one through", () => {
    const onClick = vi.fn();
    document.body.addEventListener("click", onClick);
    swallowNextClick();
    document.body.click();
    document.body.click();
    expect(onClick).toHaveBeenCalledTimes(1);
  });
});

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

describe("createHold", () => {
  it("ignores a tap", () => {
    const onHold = vi.fn();
    const hold = createHold(onHold);
    hold.down(0, 0);
    vi.advanceTimersByTime(150);
    hold.cancel();
    vi.advanceTimersByTime(HOLD_MS);
    expect(onHold).not.toHaveBeenCalled();
  });

  it("asks once when held still", () => {
    const onHold = vi.fn();
    const hold = createHold(onHold);
    hold.down(0, 0);
    hold.move(4, 3);
    vi.advanceTimersByTime(HOLD_MS);
    hold.cancel();
    expect(onHold).toHaveBeenCalledTimes(1);
  });

  it("ignores a hold that turns into a swipe", () => {
    const onHold = vi.fn();
    const hold = createHold(onHold);
    hold.down(0, 0);
    hold.move(30, 0);
    vi.advanceTimersByTime(HOLD_MS);
    expect(onHold).not.toHaveBeenCalled();
  });
});
