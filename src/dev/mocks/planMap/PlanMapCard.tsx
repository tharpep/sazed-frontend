import { useState } from "react";

import { DetailSlotContext } from "@/components/shell/detailSlot";
import { Button } from "@/components/ui/button";
import { CardFixture } from "@/dev/cardFixture";
import { useIsMobile } from "@/hooks/useIsMobile";
import { CardAnswer, CardFrame, CardHeader, MoreLine, Num } from "@/widgets/card/frame";
import { StepSquare, type StepMark } from "@/widgets/card/marks";

import { countsLine, needYou, STATUS_WORD, type MapStop, type MockPlan, type StopStatus } from "./model";
import { StopDetail } from "./StopDetail";

const MARK: Record<StopStatus, StepMark> = {
  done: "done",
  in_flight: "flight",
  needs_me: "asking",
  blocked: "blocked",
  next: "other",
  planned: "planned",
  dropped: "planned",
};

const PER_LANE = 12;

function Square({ stop, n, onOpen }: { stop: MapStop; n: number; onOpen?: (id: string) => void }) {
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

function MapCardView({ plan, onOpen }: { plan: MockPlan; onOpen?: (id: string) => void }) {
  const map = plan.map!;
  const needs = map.stops.filter((s) => s.resolved.status === "needs_me").length;
  return (
    <CardFrame>
      <CardHeader right={needs > 0 && <Num className="text-card-warn">{needYou(needs)}</Num>}>Plan map</CardHeader>
      <CardAnswer tail={`v${plan.version}`}>{plan.title}</CardAnswer>
      <div className="mb-2 text-caption text-card-ink-3">{countsLine(map.stops)}</div>
      <div className="flex flex-col gap-2.5">
        {map.lanes.map((lane) => {
          const stops = map.stops.filter((s) => s.lane === lane.id);
          const now = stops.find((s) => s.view.current);
          const shown = stops.slice(0, PER_LANE);
          return (
            <div key={lane.id} className="flex min-w-0 flex-col gap-1">
              <div className="flex min-w-0 items-baseline gap-2 text-caption">
                <span className="min-w-0 truncate text-card-ink">{lane.name}</span>
                {now && <span className="min-w-0 truncate text-card-ink-3">now: {now.title}</span>}
              </div>
              <span className="flex flex-wrap items-center gap-[3px]">
                {shown.map((s, i) => (
                  <Square key={s.id} stop={s} n={i + 1} onOpen={onOpen} />
                ))}
                {stops.length > PER_LANE && <MoreLine className="pt-0 pl-1">+{stops.length - PER_LANE}</MoreLine>}
              </span>
            </div>
          );
        })}
      </div>
    </CardFrame>
  );
}

export function PlanMapCard({ plan }: { plan: MockPlan }) {
  const isMobile = useIsMobile();
  const [selected, setSelected] = useState<string | null>(null);
  const [row, setRow] = useState<HTMLDivElement | null>(null);
  return (
    <DetailSlotContext.Provider value={row}>
      <div ref={setRow} className="flex h-full min-h-0">
        <main className="min-w-0 flex-1 overflow-y-auto">
          <div className="flex flex-col gap-6 p-4">
            <section className="flex flex-col gap-2">
              <h2 className="text-meta text-muted-foreground">In Sazed chat, console theme: tap a square for the stop</h2>
              <div className="flex w-full max-w-[720px] flex-col gap-3">
                <p className="text-body text-ink">Here's where the plan stands: {plan.title}.</p>
                <MapCardView plan={plan} onOpen={setSelected} />
              </div>
            </section>
            {!isMobile && (
              <section className="flex flex-col gap-2">
                <h2 className="text-meta text-muted-foreground">In an MCP Apps host at 320, 400 and 700: no stop detail</h2>
                <CardFixture>
                  <MapCardView plan={plan} />
                </CardFixture>
              </section>
            )}
          </div>
        </main>
        <StopDetail plan={plan} stopId={selected} onOpen={setSelected} onClose={() => setSelected(null)} />
      </div>
    </DetailSlotContext.Provider>
  );
}
