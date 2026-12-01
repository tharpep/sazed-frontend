export interface StripScroll {
  hidden: boolean;
  // The furthest point reached in the current direction: the lowest scrollTop while shown, the
  // highest while hidden. The strip flips once the page moves FLIP_PX back from it.
  anchor: number;
}

export const FLIP_PX = 24;
// Within this distance of the top the strip always shows, so a short page never loses it.
export const TOP_PX = 8;

export const STRIP_SHOWN: StripScroll = { hidden: false, anchor: 0 };

/** The strip's next state for a scroll to `top` in a scroller that can reach `max`. `user` is
 * false for a scroll nobody's finger or wheel made (a restore), which moves the anchor but never
 * hides the strip. */
export function nextStripScroll(state: StripScroll, top: number, max: number, user: boolean): StripScroll {
  // iOS rubber-banding reports scrollTop above 0 and past the end; those bounces are not intent.
  if (top < 0 || top > Math.max(0, max) + 1) return state;
  const y = Math.min(top, Math.max(0, max));
  if (y <= TOP_PX) return { hidden: false, anchor: y };
  if (!user) return { hidden: state.hidden, anchor: y };
  if (state.hidden) {
    if (y > state.anchor) return { hidden: true, anchor: y };
    return state.anchor - y >= FLIP_PX ? { hidden: false, anchor: y } : state;
  }
  if (y < state.anchor) return { hidden: false, anchor: y };
  return y - state.anchor >= FLIP_PX ? { hidden: true, anchor: y } : state;
}
