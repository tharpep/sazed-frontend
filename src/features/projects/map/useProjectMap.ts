import { useCallback, useEffect, useRef, useState } from "react";

import { getProjectMap, type ProjectMap } from "@/api/projectMap";

const POLL_MS = 10_000;

interface Seen {
  data: ProjectMap | null;
  readAt: number;
  failedAt: number | null;
}

export function useProjectMap(slug: string) {
  const [seen, setSeen] = useState<Seen>({ data: null, readAt: 0, failedAt: null });
  const sent = useRef(0);
  const applied = useRef(0);

  const load = useCallback(() => {
    const id = ++sent.current;
    const isNews = () => {
      if (id < applied.current) return false;
      applied.current = id;
      return true;
    };
    getProjectMap(slug).then(
      (data) => isNews() && setSeen({ data, readAt: Date.now(), failedAt: null }),
      () => isNews() && setSeen((prev) => ({ ...prev, failedAt: Date.now() }))
    );
  }, [slug]);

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

  return { ...seen, reload: load };
}
