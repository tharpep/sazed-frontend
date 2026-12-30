import { StatusPill } from "@/components/system";
import { Button } from "@/components/ui/button";
import { Maps } from "@/features/live/Maps";
import { NeedsYou, showsNeeds } from "@/features/live/NeedsYou";
import { Projects } from "@/features/live/Projects";
import { secondsBetween, span } from "@/features/live/format";
import { usePanelSize } from "@/features/live/size";
import { useLive } from "@/features/live/useLive";

import { RecentNow, RunningNow, SILENT_AFTER_S } from "./RunningNow";
import type { RunningPayload } from "./types";

export function RunningPanel() {
  const { payload: raw, nowMs, failed, retry } = useLive();
  const size = usePanelSize();
  const payload = raw as unknown as RunningPayload | null;
  if (!payload)
    return failed ? (
      <div className="flex items-center gap-3 px-4 py-4 desk:px-8">
        <p className="text-meta text-ink-2">Couldn&apos;t load what is running</p>
        <Button variant="outline" size="sm" className="phone:min-h-11" onClick={retry}>
          Try again
        </Button>
      </div>
    ) : (
      <p className="px-4 py-4 text-meta text-muted-foreground desk:px-8">Loading…</p>
    );
  const narrow = size === "narrow";
  const old = span(secondsBetween(payload.now, nowMs));
  const silent = payload.computers.find((c) => secondsBetween(c.heard_at, nowMs) > SILENT_AFTER_S);
  const status = failed ? `${old} old` : silent ? `${silent.name} silent` : "live";
  const pill = (
    <span className="flex items-center gap-2">
      {failed && (
        <Button variant="ghost" size="sm" className="phone:min-h-11" onClick={retry}>
          Try again
        </Button>
      )}
      <StatusPill tone={status === "live" ? "ok" : "warn"} pulse={status === "live"}>
        <span aria-live="off">{status}</span>
      </StatusPill>
    </span>
  );
  const running = <RunningNow units={payload.open} computers={payload.computers} nowMs={nowMs} pill={pill} />;
  const recent = <RecentNow rows={payload.recent} nowMs={nowMs} />;
  const projects = <Projects projects={payload.projects} size={size} />;
  const maps = <Maps maps={payload.maps} nowMs={nowMs} />;
  return (
    <div className="@container h-full min-h-0 overflow-y-auto bg-bg">
      <div className={narrow ? "flex flex-col gap-5 px-4 pt-3 pb-[calc(1.5rem+env(safe-area-inset-bottom)+var(--view-strip-space,0px)+var(--capture-space,0px))]" : "flex flex-col gap-4 px-8 pt-3 pb-6"}>
        {showsNeeds(payload.needs_you) && <NeedsYou needs={payload.needs_you} nowMs={nowMs} />}
        {payload.degraded.length > 0 && <p className="text-meta text-warn">Job steps didn&apos;t load. Trying again.</p>}
        {narrow ? (
          <>
            {running}
            {recent}
            {projects}
            {maps}
          </>
        ) : (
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
        )}
      </div>
    </div>
  );
}
