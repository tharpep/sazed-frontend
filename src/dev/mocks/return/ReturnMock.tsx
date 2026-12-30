import { useLayoutEffect, useState, type ReactNode } from "react";
import { useSearchParams } from "react-router-dom";

import { DATA_SETS, FAILS } from "../morning/data";
import { createReturnAnswers } from "./data";

const OUR_FAILS = ["returns", "act", "before", "changed", "routines", "dates", "lost", ...FAILS] as const;

export function ReturnMock({ children }: { children: ReactNode }) {
  const [search] = useSearchParams();
  const set = DATA_SETS.find((s) => s === search.get("data")) ?? "real";
  const fail = OUR_FAILS.find((f) => f === search.get("fail")) ?? null;
  const [ready, setReady] = useState(false);
  useLayoutEffect(() => {
    const original = window.fetch;
    const answer = createReturnAnswers(set, fail);
    window.fetch = async (input, init) => {
      const raw = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
      const url = new URL(raw, window.location.href);
      return /^\/(src|node_modules|@)/.test(url.pathname) ? original(input, init) : answer(url, init);
    };
    setReady(true);
    return () => {
      window.fetch = original;
      setReady(false);
    };
  }, [set, fail]);
  return ready ? <div className="flex h-full min-h-0 flex-col">{children}</div> : null;
}
