import { useCallback, useEffect, useRef, useState } from "react";

import { getLive, type LivePayload } from "@/api/live";
import { useVisiblePoll } from "@/hooks/useVisiblePoll";

const POLL_MS = 5000;
const TICK_MS = 1000;

interface Seen {
  payload: LivePayload | null;
  receivedAt: number;
  failed: boolean;
}

export function useLive() {
  const [seen, setSeen] = useState<Seen>({ payload: null, receivedAt: 0, failed: false });
  const [clock, setClock] = useState(() => Date.now());

  const latest = useRef(0);

  const load = useCallback(() => {
    const id = ++latest.current;
    getLive().then(
      (payload) => {
        if (id < latest.current) return;
        const at = Date.now();
        setSeen({ payload, receivedAt: at, failed: false });
        setClock(at);
      },
      () => id === latest.current && setSeen((prev) => ({ ...prev, failed: true })),
    );
  }, []);

  useVisiblePoll(load, POLL_MS);

  useEffect(() => {
    const id = setInterval(() => !document.hidden && setClock(Date.now()), TICK_MS);
    return () => clearInterval(id);
  }, []);

  const { payload, receivedAt, failed } = seen;
  const nowMs = payload ? Date.parse(payload.now) + Math.max(0, clock - receivedAt) : clock;
  return { payload, nowMs, failed, retry: load };
}
