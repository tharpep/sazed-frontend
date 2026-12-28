import { useMemo } from "react";

import type { ResolvedMap } from "@/api/plans";
import { clampLane, countsLine, needYou, STATUS_WORD, stopsIn, viewMap, waitingStops, type StopStatus, type ViewMap, type ViewStop } from "@/features/plans/map/model";

import { CardAnswer, CardFrame, CardHeader, MoreLine, Num } from "./card/frame";
import { StepSquare, type StepMark } from "./card/marks";

const MARK: Record<StopStatus, StepMark> = {
  done: "done",
  in_flight: "flight",
  needs_me: "asking",
  blocked: "blocked",
  next: "other",
  planned: "planned",
  dropped: "dropped",
};

function Square({ stop, n }: { stop: ViewStop; n: number }) {
  const title = `${stop.title}: ${STATUS_WORD[stop.resolved.status]}${stop.resolved.by_hand ? ", set by hand" : ""}`;
  return (
    <span className={stop.view.current ? "rounded-md outline-[1.5px] outline-offset-1 outline-card-ink" : undefined}>
      <StepSquare mark={MARK[stop.resolved.status]} label={String(n)} title={title} />
    </span>
  );
}

function Lanes({ map }: { map: ViewMap }) {
  return (
    <>
      <div className="mb-2 text-caption text-card-ink-3">{countsLine(map.stops)}</div>
      <div className="flex flex-col gap-2.5">
        {map.lanes.map((lane) => {
          const stops = stopsIn(map, lane.id);
          const now = stops.find((s) => s.view.current);
          const { shown, hidden } = clampLane(stops);
          return (
            <div key={lane.id} data-lane={lane.id} className="flex min-w-0 flex-col gap-1">
              <div className="flex min-w-0 items-baseline gap-2 text-caption">
                <span className="min-w-0 truncate text-card-ink">{lane.name}</span>
                {now && <span className="min-w-0 truncate text-card-ink-3">now: {now.title}</span>}
              </div>
              <span className="flex flex-wrap items-center gap-[3px]">
                {shown.map((s, i) => (
                  <Square key={s.id} stop={s} n={i + 1} />
                ))}
                {hidden > 0 && <MoreLine className="pt-0 pl-1">+{hidden}</MoreLine>}
              </span>
            </div>
          );
        })}
      </div>
    </>
  );
}

export interface PlanMapWidgetProps {
  slug: string;
  version: number;
  title?: string | null;
  map: ResolvedMap | null;
}

export function PlanMapWidget({ slug, version, title, map: served }: PlanMapWidgetProps) {
  const map = useMemo(() => served && viewMap(served), [served]);
  const needs = map ? waitingStops(map).length : 0;
  return (
    <CardFrame>
      <CardHeader right={needs > 0 && <Num className="text-card-warn">{needYou(needs)}</Num>}>Plan map</CardHeader>
      <CardAnswer tail={`v${version}`}>{title ?? slug}</CardAnswer>
      {map ? <Lanes map={map} /> : <div className="text-caption text-card-ink-3">This plan has no map yet.</div>}
    </CardFrame>
  );
}
