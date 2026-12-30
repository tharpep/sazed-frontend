import { useLayoutEffect, useState, type ReactNode } from "react";
import { useSearchParams } from "react-router-dom";

import { DATA_SETS } from "../morning/data";
import { createUseAnswers, USE_FAILS, USE_WEEKS } from "./data";

export function UseMock({ children }: { children: ReactNode }) {
  const [search] = useSearchParams();
  const set = DATA_SETS.find((s) => s === search.get("data")) ?? "real";
  const week = USE_WEEKS.find((w) => w === search.get("week")) ?? null;
  const fail = USE_FAILS.find((f) => f === search.get("fail")) ?? null;
  const [ready, setReady] = useState(false);
  useLayoutEffect(() => {
    const original = window.fetch;
    const answer = createUseAnswers(set, week, fail);
    window.fetch = async (input, init) => {
      const raw = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
      const url = new URL(raw, window.location.href);
      return url.pathname.endsWith("/use") ? answer() : original(input, init);
    };
    setReady(true);
    return () => {
      window.fetch = original;
      setReady(false);
    };
  }, [set, week, fail]);
  return ready ? <div className="flex h-full min-h-0 flex-col">{children}</div> : null;
}
