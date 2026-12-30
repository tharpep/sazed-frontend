import { useLayoutEffect, useRef, useState, type ReactNode } from "react";

import type { ProjectMap, RoadStep } from "@/api/projectMap";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

import { Dot } from "./Dot";
import type { MarkFor } from "./extras";
import { Glyph } from "./Glyph";
import { isMarked } from "./moved";
import type { Target } from "./usePanelTrail";
import { day, stepLook, waitText, type Look } from "./words";

const PAST_SHOWN = 2;

const STOP_CLASS =
  "relative h-auto min-h-19 shrink flex-col items-center justify-start gap-[5px] rounded-lg px-0.5 py-1 text-center text-meta leading-4 font-normal whitespace-normal text-ink desk:min-h-0";

const TITLE_CLASS: Partial<Record<Look, string>> = {
  done: "text-ink-2",
  in_flight: "text-primary",
  needs_me: "text-warn",
};

function Line({ side, done, inset = 14 }: { side: "before" | "after"; done: boolean; inset?: number }) {
  const gap = `calc(50% + ${inset}px)`;
  return (
    <span
      aria-hidden="true"
      className={cn(
        "absolute top-[17px] h-1",
        side === "before" ? "rounded-r-sm" : "rounded-l-sm",
        done ? "bg-[color-mix(in_oklab,var(--color-ok)_45%,var(--color-bg))]" : "bg-line"
      )}
      style={side === "before" ? { left: -1, right: gap } : { left: gap, right: -1 }}
    />
  );
}

interface StopProps {
  target: Target;
  glyph: ReactNode;
  spoken?: ReactNode;
  title: string;
  small?: string;
  first: boolean;
  last?: boolean;
  past: boolean;
  look: Look;
  selected: boolean;
  marked?: boolean;
  dim?: boolean;
  lit?: string;
  onOpen: (target: Target) => void;
}

function Stop({ target, glyph, spoken, title, small, first, last, past, look, selected, marked, dim, lit, onOpen }: StopProps) {
  return (
    <Button
      variant="ghost"
      data-lit={lit}
      aria-current={selected || undefined}
      onClick={() => onOpen(target)}
      className={cn(
        STOP_CLASS,
        "snap-center",
        selected && "outline-3 outline-offset-1 outline-ink outline-solid",
        dim && "opacity-30"
      )}
    >
      {!first && <Line side="before" done={past} />}
      {!last && <Line side="after" done={past} />}
      <span className="relative">
        {glyph}
        {marked && <Dot said className="absolute -top-1 -right-1.5" />}
        {spoken && <span className={cn("absolute -top-1.5", marked ? "right-full -mr-1" : "left-full -ml-1")}>{spoken}</span>}
      </span>
      <span className={cn("block max-w-full min-w-20 text-balance @max-[720px]:min-w-22", TITLE_CLASS[look])}>
        {title}
        {small && (
          <span
            className={cn(
              "mt-0.5 block text-caption leading-[15px]",
              look === "needs_me" || look === "later" ? "text-warn" : "text-muted-foreground"
            )}
          >
            {small}
          </span>
        )}
      </span>
    </Button>
  );
}

interface RoadProps {
  data: ProjectMap;
  selected: Target | undefined;
  dim: (id: string) => boolean;
  mark?: MarkFor;
  onOpen: (target: Target) => void;
}

export function Road({ data, selected, dim, mark, onOpen }: RoadProps) {
  const strip = useRef<HTMLDivElement>(null);
  const now = useRef<HTMLDivElement>(null);
  const placed = useRef(false);
  const [fade, setFade] = useState<"left" | "right" | null>(null);
  const earlier = Math.max(0, data.past.length - PAST_SHOWN);
  const shownPast = data.past.slice(-PAST_SHOWN);
  const { steps } = data.road;

  const measure = () => {
    const el = strip.current;
    if (!el) return;
    setFade(el.scrollLeft + el.clientWidth < el.scrollWidth - 2 ? "right" : el.scrollLeft > 0 ? "left" : null);
  };

  useLayoutEffect(() => {
    const el = strip.current;
    const marker = now.current;
    if (!el || !marker || placed.current) return;
    placed.current = true;
    const from = (marker.previousElementSibling ?? marker) as HTMLElement;
    el.scrollLeft = from.offsetLeft;
  }, []);

  useLayoutEffect(() => {
    measure();
    const el = strip.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const watch = new ResizeObserver(measure);
    watch.observe(el);
    return () => watch.disconnect();
  }, [steps.length, data.past.length]);

  const is = (kind: Target["kind"], id: string) => selected?.kind === kind && "id" in selected && selected.id === id;
  const stop = (step: RoadStep, i: number) => {
    const look = stepLook(step);
    return (
      <Stop
        key={step.id}
        target={{ kind: "step", id: step.id }}
        lit={`step:${step.id}`}
        glyph={<Glyph look={look} n={step.n} size="lg" />}
        spoken={mark?.([{ kind: "step", id: step.id }])}
        title={step.title}
        small={waitText(step, steps)}
        first={false}
        last={i === steps.length - 1}
        past={false}
        look={look}
        selected={is("step", step.id)}
        marked={isMarked(data, { kind: "step", id: step.id })}
        dim={dim(step.id)}
        onOpen={onOpen}
      />
    );
  };

  return (
    <div
      ref={strip}
      role="group"
      aria-label="The road"
      tabIndex={0}
      onScroll={measure}
      className={cn(
        "relative mt-3 mb-4 grid auto-cols-[minmax(min-content,1fr)] grid-flow-col overflow-x-auto pt-1 pb-1 [scrollbar-width:thin]",
        "@max-[720px]:-mx-4 @max-[720px]:mt-1.5 @max-[720px]:mb-2.5 @max-[720px]:snap-x @max-[720px]:auto-cols-[minmax(min-content,92px)] @max-[720px]:px-3 @max-[720px]:pb-1.5",
        fade === "right" && "[mask-image:linear-gradient(90deg,#000_calc(100%-28px),transparent)]",
        fade === "left" && "[mask-image:linear-gradient(90deg,transparent,#000_28px)]"
      )}
    >
      {earlier > 0 && (
        <Stop
          target={{ kind: "earlier" }}
          glyph={<Glyph look="done" size="lg" />}
          spoken={mark?.(data.past.slice(0, earlier).map((e) => ({ kind: "past", id: e.id })))}
          title={`${earlier} earlier`}
          first
          past
          look="done"
          selected={false}
          marked={data.past.slice(0, earlier).some((e) => isMarked(data, { kind: "past", id: e.id })) && isMarked(data, { kind: "earlier" })}
          onOpen={onOpen}
        />
      )}
      {shownPast.map((entry, i) => (
        <Stop
          key={entry.id}
          target={{ kind: "past", id: entry.id }}
          glyph={<Glyph look="done" size="lg" />}
          spoken={mark?.([{ kind: "past", id: entry.id }])}
          title={entry.title}
          small={day(entry.date)}
          first={i === 0 && earlier === 0}
          past
          look="done"
          selected={is("past", entry.id)}
          marked={isMarked(data, { kind: "past", id: entry.id })}
          onOpen={onOpen}
        />
      ))}
      <div ref={now} className="relative flex min-w-12 snap-center flex-col items-center gap-[5px] border border-transparent text-meta font-semibold">
        {data.past.length > 0 && <Line side="before" done inset={17} />}
        {steps.length > 0 && <Line side="after" done={false} inset={17} />}
        <span aria-hidden="true" className="relative grid size-[34px] place-items-center rounded-full border-3 border-ink bg-bg">
          <i className="size-3 rounded-full bg-ink" />
        </span>
        <span>Now</span>
      </div>
      {steps.map(stop)}
    </div>
  );
}
