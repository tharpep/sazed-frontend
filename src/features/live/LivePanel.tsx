import type { ReactNode } from "react";

import { StatusPill } from "@/components/system";
import { Button } from "@/components/ui/button";
import type { LiveComputer, LivePayload } from "@/api/live";

import { Maps } from "./Maps";
import { NeedsYou, showsNeeds } from "./NeedsYou";
import { Projects } from "./Projects";
import { Recent } from "./Recent";
import { RunningNow } from "./RunningNow";
import { secondsBetween, span } from "./format";
import { usePanelSize, type PanelSize } from "./size";
import { useLive } from "./useLive";

export const SOURCE_WORDS: Record<string, string> = {
  command: "running work and what needs you",
  open_sessions: "which sessions are open",
  helpers: "helper agents",
  session_events: "session activity",
  job_events: "job activity",
  dispatch_steps: "dispatch steps",
  held: "held actions",
  plans: "maps",
  recent: "recent results",
  trails: "the steps on each row",
};

export const LIST_SOURCES = ["command", "open_sessions"];
export const SILENT_AFTER_S = 60;

export function newestByName(computers: LiveComputer[]): LiveComputer[] {
  const newest = new Map<string, LiveComputer>();
  for (const computer of computers) {
    const kept = newest.get(computer.name);
    if (!kept || Date.parse(computer.heard_at) > Date.parse(kept.heard_at)) newest.set(computer.name, computer);
  }
  return [...newest.values()];
}

interface LiveStatusProps {
  payload: LivePayload;
  silent: LiveComputer[];
  nowMs: number;
  failed: boolean;
  partial?: boolean;
  retry: () => void;
}

export function LiveStatus({ payload, silent, nowMs, failed, partial, retry }: LiveStatusProps) {
  const lacking = partial ?? payload.degraded.includes("open_sessions");
  const status = failed ? "old" : silent.length > 0 ? `${silent[0].name} silent` : lacking ? "incomplete" : "live";
  return (
    <span className="flex items-center gap-2">
      {failed && (
        <Button variant="ghost" size="sm" className="phone:min-h-11" onClick={retry}>
          Try again
        </Button>
      )}
      <StatusPill tone={status === "live" ? "ok" : "warn"} pulse={status === "live"}>
        <span>
          {failed && <span aria-live="off">{span(secondsBetween(payload.now, nowMs))} </span>}
          {status}
        </span>
      </StatusPill>
    </span>
  );
}

export function Unreachable({ retry }: { retry: () => void }) {
  return (
    <div className="flex items-center gap-3 px-4 py-4 desk:px-8">
      <p className="text-meta text-ink-2">Couldn&apos;t load what is running</p>
      <Button variant="outline" size="sm" className="phone:min-h-11" onClick={retry}>
        Try again
      </Button>
    </div>
  );
}

interface ColumnsProps {
  payload: LivePayload;
  computers: LiveComputer[];
  silent: LiveComputer[];
  nowMs: number;
  size: PanelSize;
  pill: ReactNode;
}

function Columns({ payload, computers, silent, nowMs, size, pill }: ColumnsProps) {
  const loaded = !payload.degraded.some((name) => LIST_SOURCES.includes(name));
  const running = <RunningNow units={payload.open} computers={computers} silent={silent} loaded={loaded} asOfMs={Date.parse(payload.now)} nowMs={nowMs} pill={pill} />;
  const recent = <Recent rows={payload.recent} nowMs={nowMs} />;
  const projects = <Projects projects={payload.projects} size={size} />;
  const maps = <Maps maps={payload.maps} nowMs={nowMs} />;
  if (size === "narrow") {
    return (
      <>
        {running}
        {recent}
        {projects}
        {maps}
      </>
    );
  }
  return (
    <div className="grid items-start gap-x-8 gap-y-4 @[1000px]:grid-cols-[3fr_2fr]">
      <div className="flex min-w-0 flex-col gap-4">
        {running}
        {recent}
      </div>
      <div className="flex min-w-0 flex-col gap-4">
        {projects}
        {maps}
      </div>
    </div>
  );
}

export function LivePanel() {
  const { payload, nowMs, failed, retry } = useLive();
  const size = usePanelSize();
  if (!payload) {
    return failed ? <Unreachable retry={retry} /> : <p className="px-4 py-4 text-meta text-muted-foreground desk:px-8">Loading…</p>;
  }
  const needs = payload.needs_you.filter((need) => need.kind !== "question" || payload.degraded.includes("open_sessions"));
  const computers = newestByName(payload.computers);
  const silent = computers.filter((c) => secondsBetween(c.heard_at, Date.parse(payload.now)) > SILENT_AFTER_S);
  const missing = payload.degraded.map((name) => SOURCE_WORDS[name] ?? name).join(", ");
  return (
    <div className="@container h-full min-h-0 overflow-y-auto bg-bg">
      <div
        className={
          size === "narrow"
            ? "flex flex-col gap-5 px-4 pt-3 pb-[calc(1.5rem+env(safe-area-inset-bottom)+var(--view-strip-space,0px)+var(--capture-space,0px))]"
            : "flex flex-col gap-4 px-8 pt-3 pb-6"
        }
      >
        {showsNeeds(needs) && <NeedsYou needs={needs} nowMs={nowMs} />}
        {missing && <p className="text-meta text-warn">Couldn&apos;t load {missing}.</p>}
        <Columns
          payload={payload}
          computers={computers}
          silent={silent}
          nowMs={nowMs}
          size={size}
          pill={<LiveStatus payload={payload} silent={silent} nowMs={nowMs} failed={failed} retry={retry} />}
        />
      </div>
    </div>
  );
}
