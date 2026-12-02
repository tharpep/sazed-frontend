import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent } from "react";

import { Button } from "@/components/ui/button";
import { mainScroller } from "@/hooks/useHubScroll";
import { cn } from "@/lib/utils";
import { useNavStore } from "@/store/navStore";
import { hasViewTabs, hubDef, shortLabel } from "./hubMeta";
import { STRIP_SHOWN, nextStripScroll } from "./stripScroll";

const GESTURES = ["touchmove", "wheel", "keydown"] as const;

/** True while the page under `root` has been scrolled down by hand since the last scroll up,
 * view switch or return to the top. */
function useStripHidden(root: HTMLElement | null, navKey: string) {
  const [hidden, setHidden] = useState(false);
  const [shownKey, setShownKey] = useState(navKey);
  // Reset during render rather than in an effect, so a new view never paints with the strip away.
  if (shownKey !== navKey) {
    setShownKey(navKey);
    setHidden(false);
  }

  useEffect(() => {
    if (!root) return;
    let state = STRIP_SHOWN;
    let scroller: HTMLElement | null = null;
    // A new view restores its scroll position with scrollTop; until a finger, wheel or key moves
    // the page, every scroll is that restore.
    let user = false;

    function onGesture() {
      user = true;
    }

    function onScroll(e: Event) {
      const target = e.target;
      if (!(target instanceof HTMLElement)) return;
      if (!scroller?.isConnected || (target !== scroller && target.clientHeight > scroller.clientHeight)) {
        scroller = mainScroller(root!);
      }
      if (target !== scroller) return;
      const next = nextStripScroll(state, target.scrollTop, target.scrollHeight - target.clientHeight, user);
      if (next.hidden !== state.hidden) setHidden(next.hidden);
      state = next;
    }

    root.addEventListener("scroll", onScroll, { capture: true, passive: true });
    for (const type of GESTURES) root.addEventListener(type, onGesture, { capture: true, passive: true });
    return () => {
      root.removeEventListener("scroll", onScroll, { capture: true });
      for (const type of GESTURES) root.removeEventListener(type, onGesture, { capture: true });
    };
  }, [root, navKey]);

  return hidden;
}

const TAB_CLASS =
  "h-auto min-h-11 min-w-max shrink-0 grow basis-0 rounded-full px-3 text-meta font-normal text-ink-2 hover:bg-transparent hover:text-ink active:not-aria-[haspopup]:translate-y-0 aria-selected:bg-raised aria-selected:font-medium aria-selected:text-ink";

/** The phone's view tabs, floating over the bottom of the page just above the hub bar. Slides away
 * while the page scrolls down and while the keyboard is up; none on a hub with one view. */
export function ViewStrip({ root }: { root: HTMLElement | null }) {
  const hub = useNavStore((s) => s.hub);
  const view = useNavStore((s) => s.view[s.hub]);
  const retaps = useNavStore((s) => s.retaps);
  const go = useNavStore((s) => s.go);
  const listRef = useRef<HTMLDivElement>(null);
  const hidden = useStripHidden(root, `${hub}:${view}:${retaps}`);
  const tabs = hasViewTabs(hub);

  useLayoutEffect(() => {
    // scrollLeft rather than scrollIntoView, which would also scroll the page.
    const list = listRef.current;
    const tab = list?.querySelector<HTMLElement>("[aria-selected='true']");
    if (!list || !tab) return;
    if (tab.offsetLeft + tab.offsetWidth > list.clientWidth + list.scrollLeft) {
      list.scrollLeft = tab.offsetLeft + tab.offsetWidth - list.clientWidth + 8;
    } else if (tab.offsetLeft < list.scrollLeft) list.scrollLeft = tab.offsetLeft - 8;
  }, [hub, view]);

  if (!tabs) return null;
  const def = hubDef(hub);

  function onKeyDown(e: KeyboardEvent<HTMLDivElement>) {
    const at = def.views.findIndex((v) => v.id === view);
    const last = def.views.length - 1;
    const to = { ArrowRight: at === last ? 0 : at + 1, ArrowLeft: at === 0 ? last : at - 1, Home: 0, End: last }[e.key];
    if (to === undefined) return;
    e.preventDefault();
    go(hub, def.views[to].id);
    listRef.current?.querySelectorAll<HTMLElement>("[role='tab']")[to]?.focus();
  }

  return (
    <div
      aria-hidden={hidden || undefined}
      inert={hidden}
      className={cn(
        "absolute inset-x-0 bottom-0 z-(--z-bar) flex h-(--view-strip-h) items-center bg-bg px-3 transition-transform duration-200 ease-out motion-reduce:transition-none in-data-[keyboard=up]:pointer-events-none in-data-[keyboard=up]:translate-y-full",
        hidden && "translate-y-full"
      )}
    >
      <div
        ref={listRef}
        role="tablist"
        aria-label={`${def.label} views`}
        onKeyDown={onKeyDown}
        className="flex w-full overflow-x-auto overflow-y-hidden rounded-full border border-line bg-surface p-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {def.views.map((v) => {
          const selected = v.id === view;
          return (
            <Button
              key={v.id}
              variant="ghost"
              role="tab"
              aria-selected={selected}
              tabIndex={selected ? 0 : -1}
              onClick={() => go(hub, v.id)}
              className={TAB_CLASS}
            >
              {shortLabel(hub, v)}
            </Button>
          );
        })}
      </div>
    </div>
  );
}
