import { useEffect } from "react";

import { useCaptureQueue } from "@/features/notes/captureQueue";

import { isWorking } from "./model";
import { loadLists, useLists } from "./store";

const WORKING_MS = 3000;
const LONGEST_MS = 120_000;

export function useListsFeed() {
  const { version } = useCaptureQueue();
  const working = useLists((s) => s.data !== null && isWorking(s.data));

  useEffect(() => void loadLists(), [version]);

  useEffect(() => {
    const onVisible = () => !document.hidden && void loadLists();
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, []);

  useEffect(() => {
    if (!working) return;
    const began = Date.now();
    const timer = setInterval(() => {
      if (Date.now() - began > LONGEST_MS) clearInterval(timer);
      else if (!document.hidden) void loadLists();
    }, WORKING_MS);
    return () => clearInterval(timer);
  }, [working, version]);
}
