import { useLayoutEffect, useState, type ReactNode } from "react";
import { useSearchParams } from "react-router-dom";

import { useMorning } from "@/features/home/useMorning";

import { at, createAnswers, DATA_SETS, FAILS, type DataSet, type Fail } from "./data";
import { WallMorning } from "./WallMorning";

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

function mockClock(startClock: string) {
  const openedAt = Date.now();
  return () => new Date(Date.parse(at(0, startClock)) + Date.now() - openedAt);
}

function WallPage({ startClock, far }: { startClock: string; far: boolean }) {
  const [clock] = useState(() => mockClock(startClock));
  return <WallMorning morning={useMorning(clock)} startFar={far} />;
}

export function MorningMock() {
  const [search] = useSearchParams();
  const set = DATA_SETS.find((s) => s === search.get("data")) ?? "real";
  const fail = FAILS.find((f) => f === search.get("fail")) ?? null;
  const time = search.get("now");
  const startClock = time && /^\d\d:\d\d$/.test(time) ? time : "07:40";
  const far = search.get("step") === "far";
  return (
    <FakeAnswers key={`${set}:${fail}:${startClock}:${far}`} set={set} fail={fail}>
      <WallPage startClock={startClock} far={far} />
    </FakeAnswers>
  );
}
