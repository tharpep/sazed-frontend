import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { useSearchParams } from "react-router-dom";

import { DetailSlotContext } from "@/components/shell/detailSlot";
import { HubBottomBar } from "@/components/shell/HubBottomBar";
import { HubRail } from "@/components/shell/HubRail";
import { HubTitleRow } from "@/components/shell/HubTitleRow";
import { PhoneHeader } from "@/components/shell/PhoneHeader";
import { Composer } from "@/features/chat/Composer";
import { AskField } from "@/features/home/AskField";
import { useIsMobile } from "@/hooks/useIsMobile";
import { useNavStore } from "@/store/navStore";

import { createAnswers, DATA_SETS, FAILS, type DataSet, type Fail } from "./data";
import { MorningPanel, type OpenPanel, type Panel } from "./panel";
import { useMorning } from "./useMorning";
import { MorningLines, type Version } from "./versions";
import { WallMorning } from "./WallMorning";

const idle = () => {};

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
    useNavStore.setState({ hub: "home", open: {}, sheet: {} });
    setReady(true);
    return () => {
      window.fetch = original;
      setReady(false);
    };
  }, [set, fail]);
  return ready ? children : null;
}

function MorningPage({ version, set, startClock }: { version: Version; set: DataSet; startClock: string }) {
  const isMobile = useIsMobile();
  const morning = useMorning(set, startClock);
  const [panel, setPanel] = useState<{ panel: Panel; open: boolean } | null>(null);
  const [slot, setSlot] = useState<HTMLElement | null>(null);
  const open: OpenPanel = (next) => setPanel({ panel: next, open: true });
  const close = () => setPanel((p) => p && { ...p, open: false });

  const latest = useRef({ open, projects: morning.projects });
  useEffect(() => {
    latest.current = { open, projects: morning.projects };
  });
  const staysHome = version === "h" && !isMobile;
  useEffect(() => {
    if (!staysHome) return;
    return useNavStore.subscribe((nav) => {
      if (nav.hub === "home") return;
      const slug = Object.values(nav.open).find((item) => item?.kind === "project")?.id;
      const project = latest.current.projects?.find((p) => p.slug === slug);
      useNavStore.setState({ hub: "home", open: {}, sheet: {} });
      latest.current.open({ kind: "place", title: project?.title ?? "Another page", place: project ? "the project" : "that page" });
    });
  }, [staysHome]);

  const lines = <MorningLines version={version} morning={morning} onOpen={open} />;
  const details = <MorningPanel morning={morning} panel={panel} onOpen={open} onClose={close} />;

  if (isMobile) {
    return (
      <div className="flex h-full min-h-0 flex-col bg-bg text-ink">
        <PhoneHeader onSearch={idle} />
        <main className="flex min-h-0 flex-1 flex-col">
          {lines}
          {details}
        </main>
        <Composer variant="docked" onSend={idle} placeholder="Ask Sazed, or describe a task" />
        <HubBottomBar moreOpen={false} onMore={idle} running={morning.working.length} />
      </div>
    );
  }
  return (
    <DetailSlotContext.Provider value={slot}>
      <div ref={setSlot} className="flex h-full min-h-0 bg-sidebar text-ink">
        <HubRail onSettings={idle} />
        <main className="relative my-2 mr-2 flex min-w-0 flex-1 flex-col overflow-hidden rounded-xl border border-line bg-bg">
          <HubTitleRow onSearch={idle} onCapture={idle} onActionSlot={idle} />
          <header className="flex flex-none items-center gap-4 border-b border-line py-2 pr-[19rem] pl-8">
            <span className="flex-none text-title font-medium text-ink">
              {morning.now.toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" })}
            </span>
            <div className="ml-auto w-[360px] min-w-0 shrink">
              <AskField onSend={idle} isStreaming={false} onStop={idle} />
            </div>
          </header>
          {lines}
          {details}
        </main>
      </div>
    </DetailSlotContext.Provider>
  );
}

function WallPage({ set, startClock, far }: { set: DataSet; startClock: string; far: boolean }) {
  return <WallMorning morning={useMorning(set, startClock)} startFar={far} />;
}

export function MorningMock({ version }: { version: Version | "display" }) {
  const [search] = useSearchParams();
  const set = DATA_SETS.find((s) => s === search.get("data")) ?? "real";
  const fail = FAILS.find((f) => f === search.get("fail")) ?? null;
  const clock = search.get("now");
  const startClock = clock && /^\d\d:\d\d$/.test(clock) ? clock : "07:40";
  const far = search.get("step") === "far";
  return (
    <FakeAnswers key={`${set}:${fail}:${startClock}:${far}`} set={set} fail={fail}>
      {version === "display" ? <WallPage set={set} startClock={startClock} far={far} /> : <MorningPage version={version} set={set} startClock={startClock} />}
    </FakeAnswers>
  );
}
