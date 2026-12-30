import { useLayoutEffect, useState, type ReactNode } from "react";
import { useSearchParams } from "react-router-dom";

import { DATA_SETS } from "../morning/data";
import { BUZZ_FAILS, createBuzzAnswers } from "./data";

export function BuzzMock({ children }: { children: ReactNode }) {
  const [search] = useSearchParams();
  const set = DATA_SETS.find((s) => s === search.get("data")) ?? "real";
  const fail = BUZZ_FAILS.find((f) => f === search.get("fail")) ?? null;
  const [ready, setReady] = useState(false);
  useLayoutEffect(() => {
    const original = window.fetch;
    const answer = createBuzzAnswers(set, fail);
    window.fetch = async (input, init) => {
      const raw = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
      const url = new URL(raw, window.location.href);
      return url.pathname.includes("/buzzes") && !url.pathname.startsWith("/src") ? answer(url, init) : original(input, init);
    };
    setReady(true);
    return () => {
      window.fetch = original;
      setReady(false);
    };
  }, [set, fail]);
  return ready ? <div className="flex h-full min-h-0 flex-col">{children}</div> : null;
}
