import { useLayoutEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";

import { HubContent } from "@/components/shell/HubContent";
import { HubFrame } from "@/components/shell/HubFrame";
import { LivePanel } from "@/features/live/LivePanel";
import { NowPage } from "@/features/live/now/NowPage";
import { HistorySync } from "@/nav/history";
import { useNavStore } from "@/store/navStore";

import { createNowAnswers, DATA_SETS, NOW_FAILS } from "./data";

export function NowMock() {
  const [search] = useSearchParams();
  const set = DATA_SETS.find((s) => s === search.get("data")) ?? "real";
  const fail = NOW_FAILS.find((f) => f === search.get("fail")) ?? null;
  const [ready, setReady] = useState(false);
  useLayoutEffect(() => {
    const original = window.fetch;
    const answer = createNowAnswers(set, fail, original);
    window.fetch = async (input, init) => {
      const raw = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
      const url = new URL(raw, window.location.href);
      return /^\/(src|node_modules|@)/.test(url.pathname) ? original(input, init) : answer(url);
    };
    const nav = useNavStore.getState();
    useNavStore.setState({ hub: "work", view: { ...nav.view, work: "now" }, open: {}, read: {}, sheet: {} });
    setReady(true);
    return () => {
      window.fetch = original;
      setReady(false);
    };
  }, [set, fail]);
  if (!ready) return null;
  return (
    <>
      <HubFrame>
        <HubContent scrollKey={null}>{search.get("page") === "today" ? <LivePanel /> : <NowPage />}</HubContent>
      </HubFrame>
      <HistorySync />
    </>
  );
}
