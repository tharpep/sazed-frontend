import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from "react";
import { ChevronRight } from "lucide-react";
import { createPortal } from "react-dom";
import { useSearchParams } from "react-router-dom";

import { DetailPanel } from "@/components/shell/DetailPanel";
import { HubContent } from "@/components/shell/HubContent";
import { HubFrame } from "@/components/shell/HubFrame";
import { Button } from "@/components/ui/button";
import { NowPage } from "@/features/live/now/NowPage";
import { useFlows } from "@/features/merging/useMerging";
import { useIsMobile } from "@/hooks/useIsMobile";
import { HistorySync } from "@/nav/history";
import { useNavStore } from "@/store/navStore";

import { createMergeServer, MOMENTS, type MergeServer, type Moment } from "./answers";
import { DATA_SETS, type DataSet } from "./data";
import { ListBody } from "./ListBody";
import { closeList, listItems, openCard, openList, swapToList, useListOpen } from "./place";

const MERGE_LIST = "waits:merge";
const PRESS_EVERY_MS = 300;
const AFTER_CHANGE_MS = 1_200;
const PRESSED_ON_OPEN: readonly DataSet[] = ["offline", "lostmerged", "lostunknown"];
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

function ListPanel({ server }: { server: MergeServer }) {
  useSyncExternalStore(server.subscribe, server.version);
  const list = useListOpen();
  const cardOpen = useNavStore((s) => !!s.sheet["work:now"]);
  const isMobile = useIsMobile();
  const scroll = useRef(0);
  const waiting = server.waiting().length;
  return (
    <DetailPanel
      open={list && (isMobile || !cardOpen)}
      title="Ready to merge"
      description={`${waiting || "Nothing"} ${waiting > 1 ? "wait" : "waits"} for you`}
      onClose={() => {
        if (!cardOpen) closeList();
      }}
    >
      <ListBody server={server} scroll={scroll} />
    </DetailPanel>
  );
}

function NowWithFailures({ server }: { server: MergeServer }) {
  useSyncExternalStore(server.subscribe, server.version);
  const box = useRef<HTMLDivElement>(null);
  const [head, setHead] = useState<HTMLElement | null>(null);
  useEffect(() => {
    const find = () => setHead(box.current?.querySelector("header") ?? null);
    find();
    const watch = new MutationObserver(find);
    watch.observe(box.current!, { childList: true, subtree: true });
    return () => watch.disconnect();
  }, []);
  const stuck = server.waiting().filter((view) => view.live?.state === "failed");
  return (
    <div ref={box} className="contents">
      <NowPage />
      {head &&
        stuck.length > 0 &&
        createPortal(
          <div className="order-last -my-1 w-full">
            <Button
              variant="ghost"
              onClick={() => (stuck.length > 1 ? openList() : openCard(stuck[0].card_id))}
              className="-ml-2 h-11 gap-1 px-2 text-err hover:text-err desk:h-8"
            >
              {stuck.length} did not go live
              <ChevronRight aria-hidden="true" />
            </Button>
          </div>,
          head
        )}
    </div>
  );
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
    const { view, setPanel } = useNavStore.getState();
    useFlows.setState({ flows: {} });
    useNavStore.setState({
      hub: "work",
      view: { ...view, work: "now" },
      open: listItems(onlyList),
      read: {},
      sheet: onlyList ? {} : { "work:now": { kind: "backlog", id: server.opens } },
      setPanel: (trail) => (trail.length === 1 && trail[0] === MERGE_LIST ? swapToList() : setPanel(trail)),
    });
    setReady(true);
    return () => {
      window.fetch = original;
      useNavStore.setState({ open: {}, sheet: {}, setPanel });
      setReady(false);
    };
  }, [server, onlyList]);
  usePresses(ready, presses, set === "changed" ? AFTER_CHANGE_MS : PRESS_EVERY_MS);
  if (!ready) return null;
  return (
    <>
      <HubFrame>
        <HubContent scrollKey={null}>
          <NowWithFailures server={server} />
          <ListPanel server={server} />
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
