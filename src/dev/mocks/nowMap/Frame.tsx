import type { ReactNode } from "react";
import { ChevronRight } from "lucide-react";

import { Button } from "@/components/ui/button";
import { plural } from "@/features/live/format";
import { Pulse, Row, type KeptSteps } from "@/features/live/RunningNow";
import { Square } from "@/features/projects/map/Box";
import { Glyph } from "@/features/projects/map/Glyph";
import { cn } from "@/lib/utils";

import { NOWHERE, type NowUnit, type PartBox, type ProjectFrame, type Wait } from "./place";

export const WAITS_SHOWN = 3;
const SQUARES_SHOWN = 8;

const FRAME_CLASS = "flex min-w-0 flex-col gap-2.5 rounded-[14px] border-[1.5px] border-ink-2 bg-bg p-3 @max-[720px]:p-2.5";
const NOWHERE_CLASS = "border-dashed border-muted-foreground";
const PART_CLASS = "flex min-w-0 flex-col rounded-[10px] border border-line bg-surface";
const SELECTED_CLASS = "outline-3 outline-offset-2 outline-ink outline-solid";

export interface Hands {
  selected: string | null;
  onWait: (wait: Wait) => void;
  onProject: (slug: string) => void;
  onPart: (slug: string, part: string) => void;
  onUnit: (unit: NowUnit) => void;
}

export interface Clock {
  asOfMs: number;
  nowMs: number;
  isLost: (unit: NowUnit) => boolean;
  kept: KeptSteps;
}

function Squares({ count }: { count: number }) {
  return (
    <span aria-hidden="true" className="flex shrink-0 gap-[3px]">
      {Array.from({ length: Math.min(count, SQUARES_SHOWN) }, (_, i) => (
        <Square key={i} status="needs_me" />
      ))}
    </span>
  );
}

export function WaitRow({ wait, selected, aside, onOpen }: { wait: Wait; selected: boolean; aside?: ReactNode; onOpen: () => void }) {
  const stops = wait.kind === "answer";
  return (
    <Button
      variant="ghost"
      onClick={onOpen}
      aria-current={selected || undefined}
      className={cn(
        "grid h-auto min-h-11 w-full shrink grid-cols-[16px_minmax(0,1fr)] items-start gap-x-2 rounded-lg px-2 py-1.5 text-left font-normal whitespace-normal text-ink desk:min-h-0 desk:py-1",
        stops && "bg-warn/10 hover:bg-warn/15",
        selected && "outline-2 -outline-offset-2 outline-ink outline-solid"
      )}
    >
      <span className="grid h-[18px] place-items-center">{stops ? <Glyph look="needs_me" className="size-4" /> : <Square status="needs_me" />}</span>
      <span className="min-w-0">
        <span className="block text-meta [overflow-wrap:anywhere]">{wait.text}</span>
        <span className={cn("block text-caption", stops ? "font-medium text-warn" : "text-ink-2")}>
          {wait.leads}
          {aside}
        </span>
      </span>
    </Button>
  );
}

function Waits({ waits, hands, onMore }: { waits: Wait[]; hands: Hands; onMore: () => void }) {
  const shown = waits.length > WAITS_SHOWN + 1 ? waits.slice(0, WAITS_SHOWN) : waits;
  return (
    <>
      {shown.map((wait) => (
        <WaitRow key={wait.key} wait={wait} selected={hands.selected === wait.key} onOpen={() => hands.onWait(wait)} />
      ))}
      {waits.length > shown.length && (
        <Button
          variant="ghost"
          onClick={onMore}
          className="h-auto min-h-11 justify-start gap-1 rounded-lg px-2 pl-[30px] text-meta font-normal text-ink-2 desk:min-h-7"
        >
          {waits.length - shown.length} more wait here
        </Button>
      )}
    </>
  );
}

function Part({ slug, box, hands }: { slug: string; box: PartBox; hands: Hands }) {
  return (
    <section aria-label={box.name} className={cn(PART_CLASS, "gap-0.5 p-1", hands.selected === `part:${slug}/${box.id}` && SELECTED_CLASS)}>
      <h3 className="px-2 pt-1.5 text-body leading-[18px] font-semibold [overflow-wrap:anywhere]">{box.name}</h3>
      <Waits waits={box.waits} hands={hands} onMore={() => hands.onPart(slug, box.id)} />
    </section>
  );
}

export const waitCount = (frame: ProjectFrame, clock: Clock) =>
  frame.waits.length + frame.units.filter((u) => u.state === "needs_you" && !clock.isLost(u)).length;

function Count({ n }: { n: number }) {
  return n > 0 && <span className="ml-auto shrink-0 text-meta font-normal text-ink-2">{`${n} ${n === 1 ? "waits" : "wait"}`}</span>;
}

export function Frame({ frame, hands, clock }: { frame: ProjectFrame; hands: Hands; clock: Clock }) {
  const { slug, title, boxes, loose, units } = frame;
  return (
    <section
      aria-label={title}
      data-frame={slug}
      className={cn(FRAME_CLASS, slug === NOWHERE && NOWHERE_CLASS, hands.selected === `project:${slug}` && SELECTED_CLASS)}
    >
      <Button
        variant="ghost"
        onClick={() => hands.onProject(slug)}
        className="-my-1 h-auto min-h-11 w-full shrink justify-start gap-2.5 px-1 py-0 text-left whitespace-normal text-ink desk:min-h-7"
      >
        <span className="min-w-0 text-title leading-5 font-semibold [overflow-wrap:anywhere]">{title}</span>
        <Count n={waitCount(frame, clock)} />
      </Button>
      {units.length > 0 && (
        <div
          className={cn(
            "flex flex-col divide-y divide-line overflow-hidden rounded-[10px] border bg-surface",
            units.some((u) => u.state === "needs_you") ? "border-warn" : units.every(clock.isLost) ? "border-line" : "border-primary"
          )}
        >
          {units.map((unit) => (
            <Row
              key={`${unit.kind}:${unit.id}`}
              unit={unit}
              asOfMs={clock.asOfMs}
              nowMs={clock.nowMs}
              lost={clock.isLost(unit)}
              open={false}
              onToggle={() => hands.onUnit(unit)}
              kept={clock.kept}
            />
          ))}
        </div>
      )}
      {(boxes.length > 0 || loose.length > 0) && (
        <div className="flex flex-wrap items-stretch gap-2.5 *:grow *:basis-[200px]">
          {boxes.map((box) => (
            <Part key={box.id} slug={slug} box={box} hands={hands} />
          ))}
          {loose.length > 0 && (
            <section aria-label={slug === NOWHERE ? "Waits" : "On no part"} className="flex min-w-0 flex-col gap-0.5 p-1">
              {slug !== NOWHERE && <h3 className="px-2 pt-1.5 text-meta leading-[18px] text-ink-2">On no part yet</h3>}
              <Waits waits={loose} hands={hands} onMore={() => hands.onProject(slug)} />
            </section>
          )}
        </div>
      )}
    </section>
  );
}

function RunningLine({ unit, lost }: { unit: NowUnit; lost: boolean }) {
  const asks = unit.state === "needs_you" && !lost;
  return (
    <span
      className={cn(
        "flex min-w-0 items-center gap-2 rounded-lg border bg-surface px-2 py-1.5 text-meta",
        lost ? "border-line text-ink-2" : asks ? "border-warn text-ink" : "border-primary text-ink"
      )}
    >
      {asks && <Glyph look="needs_me" className="size-4" />}
      <span className="min-w-0 flex-1 truncate">{asks ? (unit.asks ?? unit.title) : unit.title}</span>
      {!lost && unit.helpers.length > 0 && <span className="shrink-0 text-caption text-ink-2">{plural(unit.helpers.length, "helper", "helpers")}</span>}
      {!lost && !asks && unit.pulse && <Pulse counts={unit.pulse} />}
      {lost && <span className="shrink-0 text-caption">No word</span>}
    </span>
  );
}

export function SmallFrame({ frame, hands, clock }: { frame: ProjectFrame; hands: Hands; clock: Clock }) {
  const { slug, title, boxes, loose, units } = frame;
  const places = [...boxes, ...(loose.length ? [{ id: "", name: slug === NOWHERE ? "Waiting" : "On no part yet", waits: loose }] : [])];
  return (
    <Button
      variant="ghost"
      data-frame={slug}
      onClick={() => hands.onProject(slug)}
      className={cn(
        FRAME_CLASS,
        "h-auto w-full shrink items-stretch justify-start gap-2 text-left font-normal whitespace-normal text-ink hover:bg-bg",
        slug === NOWHERE && NOWHERE_CLASS,
        hands.selected === `project:${slug}` && SELECTED_CLASS
      )}
    >
      <span className="flex items-center gap-2 px-1">
        <span className="min-w-0 flex-1 text-title leading-5 font-semibold [overflow-wrap:anywhere]">{title}</span>
        <Count n={waitCount(frame, clock)} />
        <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
      </span>
      {units.map((unit) => (
        <RunningLine key={`${unit.kind}:${unit.id}`} unit={unit} lost={clock.isLost(unit)} />
      ))}
      {places.length > 0 && (
        <span className="flex flex-col divide-y divide-line rounded-lg border border-line bg-surface px-2">
          {places.map((box) => (
            <span key={box.id} className="flex min-w-0 items-center gap-2 py-[5px] text-meta leading-[18px]">
              <span className={cn("max-w-[60%] shrink-0 truncate", box.id ? "font-medium" : "text-ink-2")}>{box.name}</span>
              <span className="min-w-0 flex-1 truncate text-ink-2">{box.waits[0].text}</span>
              {box.waits.some((w) => w.kind === "answer") && <Glyph look="needs_me" className="size-4" />}
              <Squares count={box.waits.filter((w) => w.kind !== "answer").length} />
              <span className="sr-only">{box.waits.length} waiting</span>
            </span>
          ))}
        </span>
      )}
    </Button>
  );
}
