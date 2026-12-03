// @vitest-environment happy-dom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@ricky0123/vad-web", () => ({ MicVAD: { new: vi.fn() } }));

import { Row, RowTapContext } from "./parts";
import { HOLD_MS } from "./rowHold";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let host: HTMLDivElement;
let root: Root;
const onTap = vi.fn();

beforeEach(() => {
  vi.useFakeTimers();
  onTap.mockReset();
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  act(() =>
    root.render(
      <RowTapContext.Provider value={onTap}>
        <Row item={{ key: "e1", when: "Fri 7 AM", title: "Daily scout", tone: "normal" }} />
      </RowTapContext.Provider>
    )
  );
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
  vi.runOnlyPendingTimers();
  vi.useRealTimers();
});

const row = () => host.querySelector("button")!;

describe("Row", () => {
  it("asks nothing on a tap", () => {
    act(() => {
      row().dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, clientX: 5, clientY: 5 }));
      vi.advanceTimersByTime(120);
      row().dispatchEvent(new PointerEvent("pointerup", { bubbles: true }));
      row().dispatchEvent(new MouseEvent("click", { bubbles: true, detail: 1 }));
    });
    act(() => vi.advanceTimersByTime(HOLD_MS));
    expect(onTap).not.toHaveBeenCalled();
  });

  it("asks about the row when held", () => {
    act(() => {
      row().dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, clientX: 5, clientY: 5 }));
      vi.advanceTimersByTime(HOLD_MS);
    });
    expect(onTap).toHaveBeenCalledWith("e1");
  });

  it("asks on a keyboard press", () => {
    act(() => row().dispatchEvent(new MouseEvent("click", { bubbles: true, detail: 0 })));
    expect(onTap).toHaveBeenCalledWith("e1");
  });
});
