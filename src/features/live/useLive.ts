import { useCallback, useEffect, useRef, useState } from "react";

import { getLive, type LivePayload } from "@/api/live";
import { useLiveLoad } from "@/hooks/useLiveLoad";
import { isConnected, type News } from "@/lib/liveStream";

const QUICK_MS = 5000;
const SLOW_MS = 15_000;
const TICK_MS = 1000;
const LATE_AFTER = 3;
const ASLEEP_MS = 5000;

const hears = (news: News) => news.kind !== "ready";

interface Seen {
  payload: LivePayload | null;
  receivedAt: number;
  failed: boolean;
  heard: boolean;
}

export function useLive() {
  const [seen, setSeen] = useState<Seen>({ payload: null, receivedAt: 0, failed: false, heard: false });
  const [clock, setClock] = useState(() => Date.now());
  const [wokeAt, setWokeAt] = useState(0);

  const sent = useRef(0);
  const applied = useRef(0);

  const load = useCallback(() => {
    const id = ++sent.current;
    const isNews = () => {
      if (id < applied.current) return false;
      applied.current = id;
      return true;
    };
    getLive().then(
      (payload) => {
        if (!isNews()) return;
        const at = Date.now();
        setSeen({ payload, receivedAt: at, failed: false, heard: isConnected() });
        setClock(at);
      },
      () => isNews() && setSeen((prev) => ({ ...prev, failed: true })),
    );
  }, []);

  useLiveLoad(load, { hears, quickMs: QUICK_MS, slowMs: SLOW_MS });

  useEffect(() => {
    let lastTick = Date.now();
    const tick = () => {
      if (document.hidden) return;
      const at = Date.now();
      if (at - lastTick > ASLEEP_MS) setWokeAt(at);
      lastTick = at;
      setClock(at);
    };
    const id = setInterval(tick, TICK_MS);
    return () => clearInterval(id);
  }, []);

  const { payload, receivedAt, failed, heard } = seen;
  const nowMs = payload ? Date.parse(payload.now) + Math.max(0, clock - receivedAt) : clock;
  const late = payload !== null && clock - Math.max(receivedAt, wokeAt) > LATE_AFTER * (heard || isConnected() ? SLOW_MS : QUICK_MS);
  return { payload, nowMs, failed: failed || late, retry: load };
}
