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

interface Ref {
  kind: string;
  id?: string;
}

export const refOf = (t: Ref) => ("id" in t ? `${t.kind}:${t.id}` : t.kind);

function targetOf<T extends Ref>(ref: string): T {
  const [kind, ...id] = ref.split(":");
  return (id.length ? { kind, id: id.join(":") } : { kind }) as T;
}

const trailNow = () => {
  const s = useNavStore.getState();
  return s.panel?.on === screenOf(s) ? s.panel.trail : [];
};
const setPanel = (trail: string[]) => useNavStore.getState().setPanel(trail);

let pages = 0;

export function usePanelTrail<T extends Ref = Target>() {
  const stored = useNavStore((s) => (s.panel?.on === screenOf(s) ? s.panel.trail : null));
  const trail = useMemo(() => (stored ?? []).map((ref) => targetOf<T>(ref)), [stored]);
  const opener = useRef<HTMLElement | null>(null);

  const open = useCallback((target: T) => {
    opener.current = document.activeElement as HTMLElement | null;
    setPanel([refOf(target)]);
  }, []);
  const push = useCallback((target: T) => setPanel([...trailNow(), refOf(target)]), []);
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
