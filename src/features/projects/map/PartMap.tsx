import { useRef } from "react";

import type { MapList, ProjectMap } from "@/api/projectMap";
import { cn } from "@/lib/utils";

import { Box } from "./Box";
import { topLevel, zoneFlow, type Zone } from "./model";
import { useWires } from "./useWires";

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
  onOpen: (id: string) => void;
}

export function PartMap({ data, map, selected, dim, onOpen }: PartMapProps) {
  const box = useRef<HTMLDivElement>(null);
  const wires = useWires(box, map);
  const [left, middle, right, below] = (["left", "middle", "right", "below"] as const).map((zone) =>
    topLevel(map, zone).map((part) => (
      <Box
        key={part.id}
        data={data}
        map={map}
        part={part}
        selected={selected}
        dim={dim}
        onOpen={onOpen}
        below={zone === "below"}
      />
    ))
  );
  const columns = left.length ? (right.length ? "both" : "left") : right.length ? "right" : "none";

  return (
    <div ref={box} className="relative flex flex-col gap-4 @max-[850px]:gap-3">
      <div className={cn("grid gap-x-12 gap-y-4 @max-[850px]:grid-cols-[minmax(0,1fr)] @max-[850px]:gap-3", ZONES_CLASS[columns])}>
        {left.length > 0 && (
          <>
            <div className={SIDE_CLASS}>{left}</div>
            <Flow map={map} from="left" to="middle" />
          </>
        )}
        <div className="flex min-w-0 flex-wrap gap-4 *:grow *:basis-[max(124px,calc((100%-2rem)/3))] @max-[850px]:gap-3 [&>div]:basis-full">
          {middle}
        </div>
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
      <svg aria-hidden="true" className="pointer-events-none absolute inset-0 z-[1] size-full overflow-visible @max-[850px]:hidden">
        <path d={wires} fill="none" className="stroke-ink-2" strokeWidth={1.5} />
      </svg>
    </div>
  );
}
