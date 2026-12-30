import { useCallback, useEffect, useMemo, useRef } from "react";

import { screenOf, useNavStore } from "@/store/navStore";

export type Target =
  | { kind: "part"; id: string }
  | { kind: "step"; id: string }
  | { kind: "past"; id: string }
  | { kind: "earlier" }
  | { kind: "loose" }
  | { kind: "waits" }
  | { kind: "moved" }
  | { kind: "comments" };

export const refOf = (t: Target) => ("id" in t ? `${t.kind}:${t.id}` : t.kind);

function targetOf(ref: string): Target {
  const [kind, ...id] = ref.split(":");
  return (id.length ? { kind, id: id.join(":") } : { kind }) as Target;
}

const trailNow = () => {
  const s = useNavStore.getState();
  return s.panel?.on === screenOf(s) ? s.panel.trail : [];
};
const setPanel = (trail: string[]) => useNavStore.getState().setPanel(trail);

let pages = 0;

export function usePanelTrail() {
  const stored = useNavStore((s) => (s.panel?.on === screenOf(s) ? s.panel.trail : null));
  const trail = useMemo(() => (stored ?? []).map(targetOf), [stored]);
  const opener = useRef<HTMLElement | null>(null);

  const open = useCallback((target: Target) => {
    opener.current = document.activeElement as HTMLElement | null;
    setPanel([refOf(target)]);
  }, []);
  const push = useCallback((target: Target) => setPanel([...trailNow(), refOf(target)]), []);
  const back = useCallback(() => setPanel(trailNow().slice(0, -1)), []);
  const close = useCallback(() => setPanel([]), []);

  // Never clear in the cleanup itself: a restored panel would be lost when the page remounts.
  useEffect(() => {
    pages++;
    return () => {
      pages--;
      queueMicrotask(() => pages === 0 && setPanel([]));
    };
  }, []);

  return { trail, opener, open, push, back, close };
}
