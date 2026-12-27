import { useMemo, useRef, useState } from "react";

import type { ResolvedMap } from "@/api/plans";
import { Chip, Fold, Note } from "@/components/system";
import { useIsMobile } from "@/hooks/useIsMobile";

import { MapKey } from "./MapKey";
import { countsLine, laneSummary, needYou, stopsIn, viewMap, waitingStops } from "./model";
import { StationColumn, StationRow } from "./Station";
import { StopDetail } from "./StopDetail";

function LaneSummary({ done, needs, now }: ReturnType<typeof laneSummary>) {
  return (
    <span className="font-sans">
      {done}
      {needs && <span className="text-warn"> · {needs}</span>}
      {now && <span className="text-ink-2"> · now: {now}</span>}
    </span>
  );
}

interface PlanMapProps {
  map: ResolvedMap;
  sectionTitle: (id: string) => string | undefined;
  sectionHeading: (id: string) => HTMLElement | null;
}

export function PlanMap({ map: served, sectionTitle, sectionHeading }: PlanMapProps) {
  const isMobile = useIsMobile();
  const [selected, setSelected] = useState<string | null>(null);
  const jump = useRef<string | null>(null);
  const map = useMemo(() => viewMap(served), [served]);
  const waiting = waitingStops(map);
  const firstNeeds = waiting[0];
  const broken = map.problems[0];

  function open(id: string) {
    jump.current = null;
    setSelected(id);
  }

  return (
    <section aria-label="Map" className="flex flex-col gap-3">
      <p className="text-meta text-ink-2">{countsLine(map.stops)}</p>
      {(firstNeeds || broken) && (
        <div className="flex flex-wrap gap-2">
          {firstNeeds && (
            <Chip tone="warn" onClick={() => open(firstNeeds.id)}>
              {needYou(waiting.length)}
            </Chip>
          )}
          {broken && (
            <Chip onClick={() => open(broken.stop)}>
              {map.problems.length} {map.problems.length === 1 ? "link" : "links"} to fix
            </Chip>
          )}
        </div>
      )}
      {map.problems.length > 0 && (
        <Note tone="warn" lead={`${map.problems.length} ${map.problems.length === 1 ? "link points" : "links point"} at nothing.`}>
          {map.problems.map((p) => (
            <span key={p.stop + p.link} className="[overflow-wrap:anywhere]">
              {map.stops.find((s) => s.id === p.stop)?.title}: <span className="font-mono">{p.link}</span>.{" "}
            </span>
          ))}
          The stops' statuses leave them out until the plan is fixed.
        </Note>
      )}
      <div className="flex flex-col gap-2">
        {map.lanes.map((lane) => {
          const stops = stopsIn(map, lane.id);
          const unfolded = !isMobile || stops.some((s) => s.resolved.status === "needs_me");
          return (
            <Fold
              key={`${lane.id}-${isMobile}`}
              title={lane.name}
              summary={stops.length ? <LaneSummary {...laneSummary(stops)} /> : "no stops yet"}
              defaultOpen={unfolded}
            >
              {lane.sub && <p className="px-0.5 pb-1 text-caption text-muted-foreground">{lane.sub}</p>}
              {stops.length === 0 ? (
                <p className="py-2 text-meta text-muted-foreground">This lane has no stops yet.</p>
              ) : isMobile ? (
                <StationColumn stops={stops} selected={selected} onOpen={open} />
              ) : (
                <StationRow stops={stops} selected={selected} onOpen={open} />
              )}
            </Fold>
          );
        })}
      </div>
      <MapKey />
      <StopDetail
        map={map}
        stopId={selected}
        sectionTitle={sectionTitle}
        onOpenSection={(id) => {
          jump.current = id;
          setSelected(null);
        }}
        finalFocus={() => {
          const heading = jump.current ? sectionHeading(jump.current) : null;
          jump.current = null;
          heading?.scrollIntoView({ block: "start" });
          return heading;
        }}
        onOpen={open}
        onClose={() => setSelected(null)}
      />
    </section>
  );
}
