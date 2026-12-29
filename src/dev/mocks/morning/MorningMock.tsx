import { useLayoutEffect, useState, type ReactNode } from "react";
import { useSearchParams } from "react-router-dom";

import { DisplayPage } from "@/features/display/DisplayPage";

import { createAnswers, DATA_SETS, FAILS, type DataSet, type Fail } from "./data";

function FakeAnswers({ set, fail, children }: { set: DataSet; fail: Fail; children: ReactNode }) {
  const [ready, setReady] = useState(false);
  useLayoutEffect(() => {
    const original = window.fetch;
    const answer = createAnswers(set, fail);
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
  return ready ? children : null;
}

export function MorningMock() {
  const [search] = useSearchParams();
  const set = DATA_SETS.find((s) => s === search.get("data")) ?? "real";
  const fail = FAILS.find((f) => f === search.get("fail")) ?? null;
  return (
    <FakeAnswers key={`${set}:${fail}`} set={set} fail={fail}>
      <DisplayPage />
    </FakeAnswers>
  );
}
