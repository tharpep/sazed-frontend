import { useCallback, useEffect, useRef, useState } from "react";

import { getProjectMap, type ProjectMap } from "@/api/projectMap";

const POLL_MS = 10_000;

let clock = 0;

export const stamp = () => ++clock;

interface Seen {
  data: ProjectMap | null;
  asked: number;
  readAt: number;
  failedAt: number | null;
}

export function useProjectMap(slug: string, alongside?: () => void) {
  const [seen, setSeen] = useState<Seen>({ data: null, asked: 0, readAt: 0, failedAt: null });
  const applied = useRef(0);

  const reread = useCallback(() => {
    const id = stamp();
    const isNews = () => {
      if (id < applied.current) return false;
      applied.current = id;
      return true;
    };
    getProjectMap(slug).then(
      (data) => isNews() && setSeen({ data, asked: id, readAt: Date.now(), failedAt: null }),
      () => isNews() && setSeen((prev) => ({ ...prev, failedAt: Date.now() }))
    );
  }, [slug]);

  const load = useCallback(() => {
    reread();
    alongside?.();
  }, [reread, alongside]);

  useEffect(() => {
    load();
    const tick = () => !document.hidden && load();
    const id = setInterval(tick, POLL_MS);
    document.addEventListener("visibilitychange", tick);
    window.addEventListener("focus", tick);
    return () => {
      clearInterval(id);
      document.removeEventListener("visibilitychange", tick);
      window.removeEventListener("focus", tick);
    };
  }, [load]);

  return { ...seen, reload: load, reread };
}
