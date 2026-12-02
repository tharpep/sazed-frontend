import { useRef, type PointerEvent, type SyntheticEvent } from "react";

const HOLD_MS = 450;
const MOVE_CANCEL_PX = 10;

/** Press-and-hold: `onHold` fires after 450 ms, and the click that follows the release is swallowed.
 * Spread `handlers` on the target and guard its onClick with `swallowClick()`. */
export function useLongPress(onHold: () => void) {
  const timer = useRef<number | undefined>(undefined);
  const origin = useRef<{ x: number; y: number } | null>(null);
  const fired = useRef(false);
  const cancel = () => {
    window.clearTimeout(timer.current);
    origin.current = null;
  };
  return {
    handlers: {
      onPointerDown: (e: PointerEvent) => {
        if (e.button !== 0) return;
        fired.current = false;
        origin.current = { x: e.clientX, y: e.clientY };
        timer.current = window.setTimeout(() => {
          fired.current = true;
          onHold();
        }, HOLD_MS);
      },
      onPointerMove: (e: PointerEvent) => {
        const o = origin.current;
        if (o && Math.hypot(e.clientX - o.x, e.clientY - o.y) > MOVE_CANCEL_PX) cancel();
      },
      onPointerUp: cancel,
      onPointerCancel: cancel,
      onPointerLeave: cancel,
      // Android opens the context menu on a long press; iOS's callout is off by CSS on the target.
      onContextMenu: (e: SyntheticEvent) => e.preventDefault(),
    },
    swallowClick: () => {
      const was = fired.current;
      fired.current = false;
      return was;
    },
  };
}
