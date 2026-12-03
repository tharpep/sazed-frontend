export const HOLD_MS = 600;
const SLOP_PX = 10;
const SWALLOW_MS = 1000;

/** The listening face replaces the row while the finger is still down, so the click that follows
 * the release would land on the ring under it and stop the turn the hold just started. */
export function swallowNextClick() {
  const swallow = (e: Event) => {
    e.stopPropagation();
    e.preventDefault();
  };
  window.addEventListener("click", swallow, { capture: true, once: true });
  setTimeout(() => window.removeEventListener("click", swallow, { capture: true }), SWALLOW_MS);
}

/** A row asks about itself only when held still, so a hand brushing past the kiosk never opens the mic. */
export function createHold(onHold: () => void) {
  let timer: ReturnType<typeof setTimeout> | null = null;
  let start: { x: number; y: number } | null = null;
  const cancel = () => {
    if (timer) clearTimeout(timer);
    timer = null;
    start = null;
  };
  return {
    down(x: number, y: number) {
      cancel();
      start = { x, y };
      timer = setTimeout(() => {
        timer = null;
        start = null;
        onHold();
      }, HOLD_MS);
    },
    move(x: number, y: number) {
      if (start && Math.hypot(x - start.x, y - start.y) > SLOP_PX) cancel();
    },
    cancel,
  };
}
