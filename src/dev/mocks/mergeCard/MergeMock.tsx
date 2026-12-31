import { useEffect, useLayoutEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";

import { HubContent } from "@/components/shell/HubContent";
import { HubFrame } from "@/components/shell/HubFrame";
import { NowPage } from "@/features/live/now/NowPage";
import { useFlows } from "@/features/merging/useMerging";
import { HistorySync } from "@/nav/history";
import { useNavStore } from "@/store/navStore";

import { createMergeServer, MOMENTS, type Moment } from "./answers";
import { DATA_SETS, type DataSet } from "./data";

const MERGE_LIST = "waits:merge";
const PRESS_EVERY_MS = 300;
const AFTER_CHANGE_MS = 1_200;
const PRESSED_ON_OPEN: readonly DataSet[] = ["offline", "lostnothing", "lostmerged", "lostunknown", "overtaken"];
const MERGE = ["Merge", "Merge now"];

function pressesFor(set: DataSet, moment: Moment | null): string[] {
  if (moment === "asked") return ["Merge"];
  if (moment === "noteasked") return ["Ask Claude to fix it"];
  if (moment === "live" || moment === "back") return [];
  return moment || PRESSED_ON_OPEN.includes(set) ? MERGE : [];
}

function usePresses(ready: boolean, presses: string[], every: number) {
  useEffect(() => {
    if (!ready || !presses.length) return;
    let done = 0;
    const timer = setInterval(() => {
      const buttons = [...document.querySelectorAll<HTMLButtonElement>('[data-slot="detail-panel"] footer button')];
      const button = buttons.find((b) => b.textContent === presses[done] && !b.disabled);
      if (!button) return;
      button.click();
      if (++done === presses.length) clearInterval(timer);
    }, every);
    return () => clearInterval(timer);
  }, [ready, presses, every]);
}

function Stage({ set, moment, onlyList }: { set: DataSet; moment: Moment | null; onlyList: boolean }) {
  const [server] = useState(() => createMergeServer(set, moment, window.fetch));
  const [presses] = useState(() => (onlyList ? [] : pressesFor(set, moment)));
  const [ready, setReady] = useState(false);
  useLayoutEffect(() => {
    const original = window.fetch;
    window.fetch = async (input, init) => {
      const raw = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
      const url = new URL(raw, window.location.href);
      return /^\/(src|node_modules|@)/.test(url.pathname) ? original(input, init) : server.answer(url, init);
    };
    const { view } = useNavStore.getState();
    useFlows.setState({ flows: {} });
    useNavStore.setState({
      hub: "work",
      view: { ...view, work: "now" },
      open: {},
      read: {},
      sheet: onlyList ? {} : { "work:now": { kind: "backlog", id: server.opens } },
      panel: null,
    });
    if (onlyList) useNavStore.getState().setPanel([MERGE_LIST]);
    setReady(true);
    return () => {
      window.fetch = original;
      useNavStore.setState({ sheet: {}, panel: null });
      setReady(false);
    };
  }, [server, onlyList]);
  usePresses(ready, presses, set === "changed" ? AFTER_CHANGE_MS : PRESS_EVERY_MS);
  if (!ready) return null;
  return (
    <>
      <HubFrame>
        <HubContent scrollKey={null}>
          <NowPage />
        </HubContent>
      </HubFrame>
      <HistorySync />
    </>
  );
}

export function MergeMock() {
  const [search] = useSearchParams();
  const set = DATA_SETS.find((s) => s === search.get("data")) ?? "ready";
  const moment = MOMENTS.find((m) => m === search.get("at")) ?? null;
  const onlyList = search.get("open") === "list";
  return <Stage key={`${set}:${moment}:${onlyList}`} set={set} moment={moment} onlyList={onlyList} />;
}
