import { useCallback, useEffect, useRef } from "react";

import { isConnected, listen, type News } from "@/lib/liveStream";

const BURST_MS = 1000;

interface Options {
  hears: (news: News) => boolean;
  quickMs: number;
  slowMs: number;
  enabled?: boolean;
}

export function useLiveLoad(load: () => void, { hears, quickMs, slowMs, enabled = true }: Options) {
  const latest = useRef({ load, hears });
  const loadedAt = useRef(0);

  useEffect(() => {
    latest.current = { load, hears };
  });

  const run = useCallback(() => {
    loadedAt.current = Date.now();
    latest.current.load();
  }, []);

  useEffect(() => {
    if (!enabled) return;
    let timer: ReturnType<typeof setTimeout>;
    const due = () => loadedAt.current + (isConnected() ? slowMs : quickMs);
    const schedule = () => {
      const left = due() - Date.now();
      timer = setTimeout(check, left > 0 ? Math.min(left, quickMs) : quickMs);
    };
    const check = () => {
      if (!document.hidden && Date.now() >= due()) run();
      schedule();
    };
    const onVisible = () => !document.hidden && run();
    run();
    schedule();
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [load, quickMs, slowMs, enabled, run]);

  useEffect(() => {
    if (!enabled) return;
    let wasReady = isConnected();
    let newsAt = -Infinity;
    let trailing: ReturnType<typeof setTimeout> | undefined;
    const byNews = () => {
      trailing = undefined;
      if (document.hidden) return;
      newsAt = Date.now();
      run();
    };
    const stop = listen((news) => {
      if (news.kind === "ready") {
        if (wasReady && !document.hidden) run();
        wasReady = true;
        return;
      }
      if (!latest.current.hears(news) || document.hidden || trailing !== undefined) return;
      const wait = newsAt + BURST_MS - Date.now();
      if (wait <= 0) byNews();
      else trailing = setTimeout(byNews, wait);
    });
    return () => {
      clearTimeout(trailing);
      stop();
    };
  }, [enabled, run]);
}
