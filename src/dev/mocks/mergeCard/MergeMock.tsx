import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { ChevronRight } from "lucide-react";
import { createPortal } from "react-dom";
import { useSearchParams } from "react-router-dom";

import { DetailOnTopContext } from "@/components/shell/detailSlot";
import { DetailPanel } from "@/components/shell/DetailPanel";
import { HubContent } from "@/components/shell/HubContent";
import { HubFrame } from "@/components/shell/HubFrame";
import { Button } from "@/components/ui/button";
import { NowPage } from "@/features/live/now/NowPage";
import { useIsMobile } from "@/hooks/useIsMobile";
import { HistorySync } from "@/nav/history";
import { useNavStore } from "@/store/navStore";

import { createMergeAnswers } from "./answers";
import { CardBody } from "./CardBody";
import { CardFooter } from "./CardFooter";
import { DATA_SETS, openedBy, type DataSet } from "./data";
import { ListBody } from "./ListBody";
import { closeCard, closeList, openCard, openList, placeItems, usePlace } from "./place";
import { MOMENTS, useMerging, type Merging, type Moment } from "./useMerging";
import { whereWords } from "./words";

const MERGE_LIST = "waits:merge";

function CardPanel({ id, merging }: { id: string | null; merging: Merging }) {
  const [held, setHeld] = useState(id);
  if (id && id !== held) setHeld(id);
  const card = held ? merging.shownFor(held) : null;
  if (!card) return null;
  const step = merging.stepOf(card.id);
  const close = () => {
    merging.leave(card.id);
    closeCard();
  };
  return (
    <DetailPanel
      open={id !== null}
      title={card.name}
      description={<span className="[overflow-wrap:anywhere]">{whereWords(card, step)}</span>}
      itemKey={`${card.id}:${!!step.overtaken}`}
      onClose={close}
      footer={<CardFooter card={card} merging={merging} />}
    >
      <CardBody card={card} phase={step.phase} />
    </DetailPanel>
  );
}

function Panels({ merging }: { merging: Merging }) {
  const { list, card } = usePlace();
  const isMobile = useIsMobile();
  const overPanel = useNavStore((s) => s.panel !== null);
  const scroll = useRef(0);
  return (
    <>
      <DetailPanel
        open={list && (isMobile || !card)}
        title="Ready to merge"
        description={`${merging.waiting.length || "Nothing"} ${merging.waiting.length > 1 ? "wait" : "waits"} for you`}
        onClose={() => {
          if (!card) closeList();
        }}
      >
        <ListBody merging={merging} scroll={scroll} />
      </DetailPanel>
      <DetailOnTopContext.Provider value={overPanel || (isMobile && list)}>
        <CardPanel id={card} merging={merging} />
      </DetailOnTopContext.Provider>
    </>
  );
}

function NowWithFailures({ stuck }: { stuck: Merging["stuck"] }) {
  const box = useRef<HTMLDivElement>(null);
  const [head, setHead] = useState<HTMLElement | null>(null);
  useEffect(() => {
    const find = () => setHead(box.current?.querySelector("header") ?? null);
    find();
    const watch = new MutationObserver(find);
    watch.observe(box.current!, { childList: true, subtree: true });
    return () => watch.disconnect();
  }, []);
  return (
    <div ref={box} className="contents">
      <NowPage />
      {head &&
        stuck.length > 0 &&
        createPortal(
          <div className="order-last -my-1 w-full">
            <Button
              variant="ghost"
              onClick={() => (stuck.length > 1 ? openList() : openCard(stuck[0].id))}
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
  const merging = useMerging(set, moment);
  const waiting = useRef(merging.waiting);
  const [ready, setReady] = useState(false);
  useLayoutEffect(() => {
    waiting.current = merging.waiting;
  });
  useLayoutEffect(() => {
    const original = window.fetch;
    const answer = createMergeAnswers(() => waiting.current, original);
    window.fetch = async (input, init) => {
      const raw = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
      const url = new URL(raw, window.location.href);
      return /^\/(src|node_modules|@)/.test(url.pathname) ? original(input, init) : answer(url);
    };
    const { view, openSheet, setPanel } = useNavStore.getState();
    useNavStore.setState({
      hub: "work",
      view: { ...view, work: "now" },
      open: placeItems(onlyList ? { list: true, card: null } : { list: false, card: openedBy(set) }),
      read: {},
      sheet: {},
      openSheet: (ref) => (ref.id.startsWith("merge-") ? openCard(ref.id) : openSheet(ref)),
      setPanel: (trail) => (trail.length === 1 && trail[0] === MERGE_LIST ? openList() : setPanel(trail)),
    });
    setReady(true);
    return () => {
      window.fetch = original;
      useNavStore.setState({ open: {}, openSheet, setPanel });
      setReady(false);
    };
  }, [set, onlyList]);
  if (!ready) return null;
  return (
    <>
      <HubFrame>
        <HubContent scrollKey={null}>
          <NowWithFailures stuck={merging.stuck} />
          <Panels merging={merging} />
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
