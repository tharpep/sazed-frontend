import type { ReactNode } from "react";

import { StatusPill } from "@/components/system";
import { Button } from "@/components/ui/button";
import type { LivePayload } from "@/api/live";

import { Maps } from "./Maps";
import { NeedsYou, showsNeeds } from "./NeedsYou";
import { Projects } from "./Projects";
import { Recent } from "./Recent";
import { Running } from "./Running";
import { secondsBetween, span } from "./format";
import { usePanelSize, type PanelSize } from "./size";
import { useLive } from "./useLive";

const SOURCE_WORDS: Record<string, string> = {
  command: "running work and what needs you",
  session_events: "session activity",
  job_events: "job activity",
  dispatch_steps: "dispatch steps",
  held: "held actions",
  plans: "maps",
  recent: "recent results",
};

function staleReason(payload: LivePayload, failed: boolean): string | null {
  const lines = [];
  if (failed) lines.push("The last update didn't load, so this is older.");
  if (payload.degraded.length > 0) lines.push(`Couldn't load ${payload.degraded.map((name) => SOURCE_WORDS[name] ?? name).join(", ")}.`);
  return lines.length > 0 ? lines.join(" ") : null;
}

function LiveStatus({ payload, nowMs, stale }: { payload: LivePayload; nowMs: number; stale: boolean }) {
  const lastEvent = payload.last_event_at
    ? `last event ${span(secondsBetween(payload.last_event_at, nowMs))} ago`
    : "no events yet";
  return (
    <StatusPill tone={stale ? "warn" : "ok"} pulse={!stale}>
      <span>
        {stale ? "stale" : "live"}
        <span aria-live="off"> · {lastEvent}</span>
      </span>
    </StatusPill>
  );
}

function Unreachable({ retry }: { retry: () => void }) {
  return (
    <div className="flex items-center gap-3 px-4 py-4 desk:px-8">
      <p className="text-meta text-muted-foreground">Can&apos;t reach the board</p>
      <Button variant="outline" size="sm" className="phone:min-h-11" onClick={retry}>
        Try again
      </Button>
    </div>
  );
}

function Columns({ payload, nowMs, size, pill }: { payload: LivePayload; nowMs: number; size: PanelSize; pill: ReactNode }) {
  const sinceReceipt = Math.max(0, Math.floor((nowMs - Date.parse(payload.now)) / 1000));
  const running = <Running loaded={!payload.degraded.includes("command")} units={payload.running} paused={payload.paused_sessions} size={size} sinceReceipt={sinceReceipt} pill={pill} />;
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
  const reason = staleReason(payload, failed);
  const pill = <LiveStatus payload={payload} nowMs={nowMs} stale={reason !== null} />;
  const needsRow = showsNeeds(payload.needs_you);
  const pillInNeeds = needsRow && size === "wide";
  return (
    <div className="@container h-full min-h-0 overflow-y-auto bg-bg">
      <div
        className={
          size === "narrow"
            ? "flex flex-col gap-5 px-4 pt-3 pb-[calc(1.5rem+env(safe-area-inset-bottom)+var(--view-strip-space,0px)+var(--capture-space,0px))]"
            : "flex flex-col gap-4 px-8 pt-3 pb-6"
        }
      >
        {needsRow && <NeedsYou needs={payload.needs_you} nowMs={nowMs} pill={pillInNeeds ? pill : undefined} />}
        {reason && <p className="text-meta text-warn">{reason}</p>}
        <Columns payload={payload} nowMs={nowMs} size={size} pill={pillInNeeds ? undefined : pill} />
      </div>
    </div>
  );
}
