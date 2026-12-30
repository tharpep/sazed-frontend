import { useCallback, useEffect, useRef, useState } from "react";

export type Target =
  | { kind: "part"; id: string }
  | { kind: "step"; id: string }
  | { kind: "past"; id: string }
  | { kind: "earlier" }
  | { kind: "loose" };

const FLAG = "sazedPanel";

export function usePanelTrail() {
  const [trail, setTrail] = useState<Target[]>([]);
  const opener = useRef<HTMLElement | null>(null);
  const isOpen = trail.length > 0;

  const open = useCallback((target: Target) => {
    opener.current = document.activeElement as HTMLElement | null;
    setTrail([target]);
  }, []);
  const push = useCallback((target: Target) => setTrail((t) => [...t, target]), []);
  const back = useCallback(() => setTrail((t) => t.slice(0, -1)), []);
  const close = useCallback(() => {
    setTrail([]);
    if (window.history.state?.[FLAG]) window.history.back();
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    if (!window.history.state?.[FLAG]) window.history.pushState({ ...window.history.state, [FLAG]: true }, "");
    const onPop = (e: PopStateEvent) => {
      if (!e.state?.[FLAG]) setTrail([]);
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, [isOpen]);

  return { trail, opener, open, push, back, close };
}
