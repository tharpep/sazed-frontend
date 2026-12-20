import { Button } from "@/components/ui/button";
import { CardAnswer, CardFrame, CardHeader, MoreLine, Num } from "@/widgets/card/frame";
import { StepSquare, type StepMark } from "@/widgets/card/marks";

import { clampLane, countsLine, needYou, STATUS_WORD, stopsIn, type StopStatus, type ViewMap, type ViewStop } from "./model";

const MARK: Record<StopStatus, StepMark> = {
  done: "done",
  in_flight: "flight",
  needs_me: "asking",
  blocked: "blocked",
  next: "other",
  planned: "planned",
  dropped: "dropped",
};

function Square({ stop, n, onOpen }: { stop: ViewStop; n: number; onOpen?: (id: string) => void }) {
  const title = `${stop.title}: ${STATUS_WORD[stop.resolved.status]}${stop.resolved.by_hand ? ", set by hand" : ""}`;
  const square = (
    <span className={stop.view.current ? "rounded-md outline-[1.5px] outline-offset-1 outline-card-ink" : undefined}>
      <StepSquare mark={MARK[stop.resolved.status]} label={String(n)} title={title} />
    </span>
  );
  if (!onOpen) return square;
  return (
    <Button variant="ghost" size="icon-xs" className="size-auto rounded-md p-0" onClick={() => onOpen(stop.id)} aria-label={title}>
      {square}
    </Button>
  );
}

interface PlanMapCardProps {
  title: string;
  version: number;
  map: ViewMap;
  onOpen?: (id: string) => void;
}

export function PlanMapCard({ title, version, map, onOpen }: PlanMapCardProps) {
  const needs = map.stops.filter((s) => s.resolved.status === "needs_me").length;
  return (
    <CardFrame>
      <CardHeader right={needs > 0 && <Num className="text-card-warn">{needYou(needs)}</Num>}>Plan map</CardHeader>
      <CardAnswer tail={`v${version}`}>{title}</CardAnswer>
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
                  <Square key={s.id} stop={s} n={i + 1} onOpen={onOpen} />
                ))}
                {hidden > 0 && <MoreLine className="pt-0 pl-1">+{hidden}</MoreLine>}
              </span>
            </div>
          );
        })}
      </div>
    </CardFrame>
  );
}
