import { useRef, useState, type SyntheticEvent } from "react";

import type { MapList, ProjectMap } from "@/api/projectMap";
import { cn } from "@/lib/utils";

import { Box } from "./Box";
import type { MarkFor } from "./extras";
import { childrenOf, topLevel, under, zoneFlow, type Zone } from "./model";
import { useWires } from "./useWires";
import type { Wire } from "./wires";

const ARROW = { down: "↓", up: "↑", both: "↕" } as const;

const ZONES_CLASS = {
  both: "grid-cols-[minmax(0,1fr)_minmax(0,3.6fr)_minmax(0,1fr)]",
  left: "grid-cols-[minmax(0,1fr)_minmax(0,3.6fr)]",
  right: "grid-cols-[minmax(0,3.6fr)_minmax(0,1fr)]",
  none: "grid-cols-[minmax(0,1fr)]",
};

const ZONE_CLASS = "flex min-w-0 flex-col gap-4 *:flex-auto @max-[850px]:gap-3";

const SIDE_CLASS = cn(
  ZONE_CLASS,
  "@max-[850px]:flex-row @max-[850px]:flex-wrap @max-[850px]:*:basis-[140px] @max-[720px]:*:data-short:basis-full"
);

const ROWS_CLASS = "flex min-w-0 flex-wrap gap-4 *:grow @max-[850px]:gap-3 [&>div]:basis-full";

const MIDDLE_CLASS: Record<number, string> = {
  1: ZONE_CLASS,
  2: cn(ROWS_CLASS, "*:basis-[max(124px,calc((100%-1rem)/2))]"),
  3: cn(ROWS_CLASS, "*:basis-[max(124px,calc((100%-2rem)/3))]"),
};

const QUIET_CLASS = "stroke-[color-mix(in_oklab,var(--color-ink-2)_45%,var(--color-bg))]";

function perRow(map: MapList): number {
  const boxes = (zone: Zone) => topLevel(map, zone).flatMap((part) => under(map, part.id));
  const plain = boxes("middle").filter((id) => !childrenOf(map, id).length).length;
  const beside = Math.max(boxes("left").length, boxes("right").length);
  return beside ? Math.min(3, Math.max(1, Math.ceil(plain / beside))) : 3;
}

const partAt = (e: SyntheticEvent) =>
  (e.target as Element).closest("[data-lit^='part:']")?.getAttribute("data-lit")!.slice("part:".length) ?? null;

function Lines({ wires, active }: { wires: Wire[]; active: (string | null)[] }) {
  const lit = (w: Wire) => [w.from, w.to, ...w.ends].some((id) => active.includes(id));
  return (
    <svg data-lines aria-hidden="true" className="pointer-events-none absolute inset-0 z-[1] size-full overflow-visible @max-[850px]:hidden">
      {[...wires]
        .sort((a, b) => Number(lit(a)) - Number(lit(b)))
        .map((w) => (
          <path
            key={`${w.from} > ${w.to}`}
            d={w.d}
            data-to={w.ends[1]}
            fill="none"
            className={w.bent && !lit(w) ? QUIET_CLASS : "stroke-ink-2"}
            strokeWidth={1.5}
          />
        ))}
    </svg>
  );
}

function Flow({ map, from, to }: { map: MapList; from: Zone; to: Zone }) {
  const way = zoneFlow(map, from, to);
  if (!way) return null;
  return (
    <span aria-hidden="true" className="-my-1 hidden text-center leading-4 text-ink-2 @max-[850px]:block">
      {ARROW[way]}
    </span>
  );
}

interface PartMapProps {
  data: ProjectMap;
  map: MapList;
  selected: string | null;
  dim: (id: string) => boolean;
  mark?: MarkFor;
  onOpen: (id: string) => void;
}

export function PartMap({ data, map, selected, dim, mark, onOpen }: PartMapProps) {
  const box = useRef<HTMLDivElement>(null);
  const wires = useWires(box, map);
  const [pointed, setPointed] = useState<string | null>(null);
  const [focused, setFocused] = useState<string | null>(null);
  const [left, middle, right, below] = (["left", "middle", "right", "below"] as const).map((zone) =>
    topLevel(map, zone).map((part) => (
      <Box
        key={part.id}
        data={data}
        map={map}
        part={part}
        selected={selected}
        dim={dim}
        mark={mark}
        onOpen={onOpen}
        below={zone === "below"}
      />
    ))
  );
  const columns = left.length ? (right.length ? "both" : "left") : right.length ? "right" : "none";

  return (
    <div
      ref={box}
      className="relative flex flex-col gap-4 @max-[850px]:gap-3"
      onPointerOver={(e) => setPointed(partAt(e))}
      onPointerLeave={() => setPointed(null)}
      onFocus={(e) => setFocused(partAt(e))}
      onBlur={() => setFocused(null)}
    >
      <div className={cn("grid gap-x-12 gap-y-4 @max-[850px]:grid-cols-[minmax(0,1fr)] @max-[850px]:gap-3", ZONES_CLASS[columns])}>
        {left.length > 0 && (
          <>
            <div className={SIDE_CLASS}>{left}</div>
            <Flow map={map} from="left" to="middle" />
          </>
        )}
        <div className={MIDDLE_CLASS[perRow(map)]}>{middle}</div>
        {right.length > 0 && (
          <>
            <Flow map={map} from="middle" to="right" />
            <div className={SIDE_CLASS}>{right}</div>
          </>
        )}
      </div>
      {below.length > 0 && (
        <div className="flex flex-wrap gap-4 *:flex-[1_1_260px] @max-[850px]:gap-3 @max-[850px]:*:basis-[140px] @max-[720px]:*:data-short:basis-full">
          {below}
        </div>
      )}
      <Lines wires={wires} active={[pointed, focused, selected]} />
    </div>
  );
}
