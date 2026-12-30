import { useLayoutEffect, useState, type ReactNode } from "react";
import { useSearchParams } from "react-router-dom";

import { DATA_SETS } from "../morning/data";
import { createRunningAnswers, RUNNING_ACTS, RUNNING_FAILS } from "./data";

export function RunningMock({ children }: { children: ReactNode }) {
  const [search] = useSearchParams();
  const set = DATA_SETS.find((s) => s === search.get("data")) ?? "real";
  const fail = RUNNING_FAILS.find((f) => f === search.get("fail")) ?? null;
  const act = RUNNING_ACTS.find((a) => a === search.get("act")) ?? null;
  const [ready, setReady] = useState(false);
  useLayoutEffect(() => {
    const original = window.fetch;
    const answer = createRunningAnswers(set, fail, act);
    window.fetch = async (input, init) => {
      const raw = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
      const url = new URL(raw, window.location.href);
      return /\/(board\/live|sessions\/)/.test(url.pathname) && !url.pathname.startsWith("/src") ? answer(url) : original(input, init);
    };
    setReady(true);
    return () => {
      window.fetch = original;
      setReady(false);
    };
  }, [set, fail, act]);
  return ready ? <div className="flex h-full min-h-0 flex-col">{children}</div> : null;
}
