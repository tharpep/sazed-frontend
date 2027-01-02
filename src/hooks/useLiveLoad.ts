import { useCallback, useEffect, useRef } from "react";

import { isConnected, listen, type News } from "@/lib/liveStream";

const BURST_MS = 1000;

interface Options {
  hears: (news: News) => boolean;
  quickMs: number;
  slowMs: number;
  enabled?: boolean;
}

export function useLiveLoad(load: (why?: News | Event) => void, { hears, quickMs, slowMs, enabled = true }: Options) {
  const latest = useRef({ load, hears });
  const loadedAt = useRef(0);

  useEffect(() => {
    latest.current = { load, hears };
  });

  const run = useCallback((why?: News | Event) => {
    loadedAt.current = Date.now();
    latest.current.load(why);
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
    const onVisible = (e: Event) => !document.hidden && run(e);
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
    let newest: News;
    const byNews = () => {
      trailing = undefined;
      if (document.hidden) return;
      newsAt = Date.now();
      run(newest);
    };
    const stop = listen((news) => {
      if (news.kind === "ready") {
        if (!document.hidden && (wasReady || Date.now() - loadedAt.current >= BURST_MS)) run(news);
        wasReady = true;
        return;
      }
      if (!latest.current.hears(news) || document.hidden) return;
      newest = news;
      if (trailing !== undefined) return;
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
