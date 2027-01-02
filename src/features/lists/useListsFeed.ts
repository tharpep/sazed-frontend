import { useEffect, useState } from "react";

import { useCaptureQueue } from "@/features/notes/captureQueue";

import { working } from "./model";
import { loadLists, useLists } from "./store";

const WORKING_MS = 3000;
const LONGEST_MS = 120_000;

export function useListsFeed() {
  const { version } = useCaptureQueue();
  const waitingFor = useLists((s) => (s.data ? working(s.data) : ""));
  const [visits, setVisits] = useState(0);

  useEffect(() => void loadLists(), [version]);

  useEffect(() => {
    const onVisible = () => {
      if (document.hidden) return;
      setVisits((n) => n + 1);
      void loadLists();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, []);

  useEffect(() => {
    if (!waitingFor) return;
    const began = Date.now();
    const timer = setInterval(() => {
      if (Date.now() - began > LONGEST_MS) clearInterval(timer);
      else if (!document.hidden) void loadLists();
    }, WORKING_MS);
    return () => clearInterval(timer);
  }, [waitingFor, version, visits]);
}
