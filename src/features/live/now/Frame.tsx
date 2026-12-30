import type { LiveOpenUnit } from "@/api/live";
import { Button } from "@/components/ui/button";
import { Square } from "@/features/projects/map/Box";
import { Glyph } from "@/features/projects/map/Glyph";
import { cn } from "@/lib/utils";

import { plural } from "../format";
import { Row, type KeptSteps } from "../RunningNow";
import { isPlan, LOOSE, NOWHERE, stops, type PartBox, type ProjectFrame, type Wait } from "./model";

const SQUARES_SHOWN = 8;

const FRAME_CLASS = "flex min-w-0 flex-col gap-2.5 rounded-[14px] border-[1.5px] border-ink-2 bg-bg p-3 @max-[720px]:p-2.5";
const NOWHERE_CLASS = "border-dashed border-muted-foreground";
const PART_CLASS = "h-auto min-h-11 min-w-0 shrink flex-col items-start justify-between gap-1 rounded-[10px] border-line px-2.5 py-2 text-left font-normal whitespace-normal text-ink";
const SELECTED_CLASS = "outline-3 outline-offset-2 outline-ink outline-solid";

export interface Hands {
  selected: string | null;
  shown: string | null;
  onWait: (wait: Wait) => void;
  onProject: (slug: string) => void;
  onPart: (slug: string, part: string) => void;
  onUnit: (unit: LiveOpenUnit) => void;
}

export interface Clock {
  asOfMs: number;
  nowMs: number;
  isLost: (unit: LiveOpenUnit) => boolean;
  kept: KeptSteps;
}

export const waitCount = (waits: Wait[], units: LiveOpenUnit[], clock: Clock) =>
  waits.filter((w) => !isPlan(w)).length + units.filter((u) => u.state === "needs_you" && !clock.isLost(u)).length;

function Part({ slug, box, hands }: { slug: string; box: PartBox; hands: Hands }) {
  const plans = box.waits.filter(isPlan).length;
  const waiting = box.waits.length - plans;
  const stopped = box.waits.some(stops);
  return (
    <Button
      variant="outline"
      data-part={box.id}
      onClick={() => hands.onPart(slug, box.id)}
      className={cn(
        PART_CLASS,
        waiting ? "bg-surface" : "bg-bg",
        stopped && "border-warn/60",
        box.id === LOOSE && "border-dashed",
        hands.shown === `part:${slug}/${box.id}` && SELECTED_CLASS
      )}
    >
      <span className={cn("max-w-full text-meta leading-[18px] [overflow-wrap:anywhere]", waiting ? "font-semibold" : "text-ink-2")}>{box.name}</span>
      <span className="flex max-w-full flex-wrap items-center gap-x-1.5 gap-y-0.5 text-meta leading-[18px]">
        {stopped && (
          <>
            <Glyph look="needs_me" className="size-4" />
            <span className="sr-only">Stopped until you answer</span>
          </>
        )}
        {waiting > 0 && (
          <>
            <span aria-hidden="true" className="flex gap-[3px]">
              {Array.from({ length: Math.min(waiting, SQUARES_SHOWN) }, (_, i) => (
                <Square key={i} status="needs_me" />
              ))}
            </span>
            <span className="font-medium tabular-nums">{waiting}</span>
            <span className="sr-only">waiting</span>
          </>
        )}
        {plans > 0 && <span className="text-ink-2">{plural(plans, "plan", "plans")}</span>}
      </span>
    </Button>
  );
}

export function Frame({ frame, hands, clock }: { frame: ProjectFrame; hands: Hands; clock: Clock }) {
  const { slug, title, boxes, units } = frame;
  const waiting = waitCount(frame.waits, units, clock);
  return (
    <section
      aria-label={title}
      data-frame={slug}
      className={cn(FRAME_CLASS, slug === NOWHERE && NOWHERE_CLASS, hands.shown === `project:${slug}` && SELECTED_CLASS)}
    >
      <Button
        variant="ghost"
        onClick={() => hands.onProject(slug)}
        className="-my-1 h-auto min-h-11 w-full shrink justify-start gap-2.5 px-1 py-0 text-left whitespace-normal text-ink desk:min-h-7"
      >
        <span className="min-w-0 text-title leading-5 font-semibold [overflow-wrap:anywhere]">{title}</span>
        {waiting > 0 && <span className="ml-auto shrink-0 text-meta font-normal text-ink-2">{`${waiting} ${waiting === 1 ? "waits" : "wait"}`}</span>}
      </Button>
      {units.length > 0 && (
        <div
          className={cn(
            "flex flex-col divide-y divide-line overflow-hidden rounded-[10px] border bg-surface",
            units.some((u) => u.state === "needs_you" && !clock.isLost(u)) ? "border-warn" : units.every(clock.isLost) ? "border-line" : "border-primary"
          )}
        >
          {units.map((unit) => (
            <Row
              key={`${unit.kind}:${unit.id}`}
              unit={unit}
              asOfMs={clock.asOfMs}
              nowMs={clock.nowMs}
              lost={clock.isLost(unit)}
              onToggle={() => hands.onUnit(unit)}
              kept={clock.kept}
            />
          ))}
        </div>
      )}
      {boxes.length > 0 && (
        <div className="flex flex-wrap items-stretch gap-2 *:grow *:basis-[140px]">
          {boxes.map((box) => (
            <Part key={box.id} slug={slug} box={box} hands={hands} />
          ))}
        </div>
      )}
    </section>
  );
}
