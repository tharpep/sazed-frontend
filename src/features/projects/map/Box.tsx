import type { MapCard, MapCardStatus, MapList, MapPart, ProjectMap, RoadStep } from "@/api/projectMap";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

import type { MarkFor } from "./extras";
import { Glyph } from "./Glyph";
import { Dot } from "./Dot";
import { childrenOf, partState, stepsOn, type PartState } from "./model";
import { isMarked } from "./moved";
import { stepLook, waitText } from "./words";

const STEPS_SHOWN = 4;

const SQUARE_CLASS: Record<MapCardStatus, string> = {
  done: "bg-[color-mix(in_oklab,var(--color-ok)_70%,var(--color-surface))]",
  needs_me: "bg-warn",
  in_flight: "bg-primary",
  stalled: "border border-primary",
  next: "border border-muted-foreground",
};

const SQUARE_ORDER: MapCardStatus[] = ["done", "needs_me", "in_flight", "stalled", "next"];

export function Square({ status, moved, className }: { status: MapCardStatus; moved?: boolean; className?: string }) {
  return <i className={cn("size-[7px] shrink-0 rounded-[2px]", SQUARE_CLASS[status], moved && "ring-1 ring-ink", className)} />;
}

function Squares({ cards, moved }: { cards: MapCard[]; moved: string[] }) {
  if (!cards.length) return null;
  const sorted = [...cards].sort((a, b) => SQUARE_ORDER.indexOf(a.status) - SQUARE_ORDER.indexOf(b.status) || Number(moved.includes(a.id)) - Number(moved.includes(b.id)));
  return (
    <span aria-hidden="true" className="mt-auto flex flex-wrap gap-[3px] pt-1">
      {sorted.map((c) => (
        <Square key={c.id} status={c.status} moved={moved.includes(c.id)} />
      ))}
    </span>
  );
}

function Pins({ on, steps, wide }: { on: RoadStep[]; steps: RoadStep[]; wide: boolean }) {
  if (!on.length) return null;
  const shown = on.length > STEPS_SHOWN + 1 ? STEPS_SHOWN : on.length;
  return (
    <span
      className={cn(
        "gap-[5px]",
        wide ? "grid grid-cols-[repeat(auto-fit,minmax(min(100%,170px),1fr))] content-start gap-x-4" : "flex flex-col"
      )}
    >
      {on.slice(0, shown).map((s) => {
        const look = stepLook(s);
        return (
          <span key={s.id} className="grid grid-cols-[22px_minmax(0,1fr)] content-start gap-[7px] text-meta leading-[17px]">
            <Glyph look={look} n={s.n} />
            <span
              className={cn(
                "pt-0.5 [overflow-wrap:anywhere]",
                look === "in_flight" && "font-medium text-primary",
                look === "needs_me" && "font-medium text-warn"
              )}
            >
              {s.title}
              {s.needs && <span className="block text-caption leading-[15px] font-normal text-warn">{waitText(s, steps)}</span>}
            </span>
          </span>
        );
      })}
      {on.length > shown && <span className="pl-[29px] text-meta text-muted-foreground">and {on.length - shown} more</span>}
    </span>
  );
}

const PART_CLASS =
  "relative z-[2] h-auto min-h-22 w-full min-w-0 shrink flex-col items-stretch justify-start gap-1.5 rounded-[10px] border border-line bg-surface p-3 text-left font-normal whitespace-normal text-ink hover:border-ink-2 hover:bg-surface @max-[720px]:min-h-19 @max-[720px]:p-2.5";

const STATE_CLASS: Record<PartState, string> = {
  "": "",
  in_flight: "border-primary shadow-[inset_0_0_0_1px_var(--color-primary)] hover:border-primary",
  needs_me: "border-warn shadow-[inset_0_0_0_1px_var(--color-warn)] hover:border-warn",
  none: "border-dashed border-muted-foreground bg-bg hover:bg-bg",
};

const SELECTED_CLASS = "outline-3 outline-offset-2 outline-ink outline-solid";

export interface BoxProps {
  data: ProjectMap;
  map: MapList;
  part: MapPart;
  selected: string | null;
  dim: (id: string) => boolean;
  mark?: MarkFor;
  onOpen: (id: string) => void;
  below?: boolean;
}

export function Box(props: BoxProps) {
  const { data, map, part, selected, dim, mark, onOpen, below = false } = props;
  const kids = childrenOf(map, part.id);
  const on = stepsOn(data, part.id);
  const cards = data.cards.filter((c) => c.part === part.id);
  const marked = isMarked(data, { kind: "part", id: part.id });
  const moved = marked ? data.moved!.cards : [];
  const spoken = mark?.([{ kind: "part", id: part.id }]);
  const press = {
    "data-lit": `part:${part.id}`,
    "aria-current": selected === part.id || undefined,
    onClick: () => onOpen(part.id),
  };

  if (kids.length)
    return (
      <div
        data-part={part.id}
        className={cn(
          "relative flex flex-col gap-3 rounded-[14px] border-[1.5px] border-ink-2 bg-bg p-3 @max-[720px]:p-2.5",
          part.in && "basis-full! rounded-xl border-line bg-raised",
          data.waits && partState(data, part.id) === "needs_me" && STATE_CLASS.needs_me,
          selected === part.id && SELECTED_CLASS
        )}
      >
        <Button
          variant="ghost"
          {...press}
          className={cn(
            "h-auto min-h-11 w-full shrink flex-col items-stretch justify-center gap-1.5 px-1 py-0 text-left font-normal whitespace-normal text-ink desk:min-h-6 @max-[720px]:-my-2 @max-[720px]:py-2",
            spoken && "relative"
          )}
        >
          {marked && <span className="sr-only">Moved since your last visit. </span>}
          {spoken && <span className="absolute top-0 right-0">{spoken}</span>}
          <span className={cn("flex flex-wrap items-baseline gap-x-2.5", spoken && "pr-6")}>
            <span className="text-title leading-5 font-semibold [overflow-wrap:anywhere]">{part.name}</span>
            <span className="text-meta text-ink-2 [overflow-wrap:anywhere]">{part.what}</span>
          </span>
          <Pins on={on} steps={data.road.steps} wide />
          <Squares cards={cards} moved={moved} />
        </Button>
        {marked && <Dot className="absolute -top-1.5 -right-1.5 z-[3]" />}
        <div className="flex flex-1 flex-wrap gap-3 *:grow *:basis-[172px] @max-[720px]:gap-2.5 @max-[720px]:*:basis-[124px]">
          {kids.map((kid) => (
            <Box key={kid.id} {...props} part={kid} below={false} />
          ))}
        </div>
      </div>
    );

  return (
    <Button
      variant="ghost"
      data-part={part.id}
      data-short={on.length ? undefined : true}
      {...press}
      style={below ? { flexGrow: 1 + Math.min(3, on.length) } : undefined}
      className={cn(
        PART_CLASS,
        STATE_CLASS[partState(data, part.id)],
        selected === part.id && SELECTED_CLASS,
        dim(part.id) && "opacity-30"
      )}
    >
      {spoken && <span className="absolute top-1 right-1">{spoken}</span>}
      <span className={cn("block text-title leading-5 font-semibold [overflow-wrap:anywhere]", spoken && "pr-2.5")}>{part.name}</span>
      <span className="block text-meta leading-[17px] text-ink-2 [overflow-wrap:anywhere]">{part.what}</span>
      <Pins on={on} steps={data.road.steps} wide={below} />
      <Squares cards={cards} moved={moved} />
      {marked && <Dot said className="absolute -top-1.5 -right-1.5" />}
    </Button>
  );
}
