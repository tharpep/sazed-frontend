import { useEffect, useState } from "react";

import { briefSinceEpochMs, readLastLookedEpochMs, writeLastLookedEpochMs } from "./lastLooked";

export interface LastLooked {
  sinceEpochMs: number;
  marked: boolean;
}

function look(): LastLooked {
  return { sinceEpochMs: briefSinceEpochMs(Date.now()), marked: readLastLookedEpochMs() !== null };
}

export function useLastLooked(): LastLooked {
  const [last, setLast] = useState(look);

  useEffect(() => {
    const mark = () => writeLastLookedEpochMs(Date.now());
    const onVisibility = () => (document.hidden ? mark() : setLast(look()));
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("pagehide", mark);
    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("pagehide", mark);
      mark();
    };
  }, []);

  return last;
}
