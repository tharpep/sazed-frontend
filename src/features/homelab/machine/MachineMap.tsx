import { useMemo, useRef, useState, type CSSProperties, type SyntheticEvent } from "react";
import { ChevronRight } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { useWires } from "@/features/projects/map/useWires";
import type { Wire } from "@/features/projects/map/wires";
import { useIsMobile } from "@/hooks/useIsMobile";
import { cn } from "@/lib/utils";

import { HeadBar } from "./Bar";
import { MachineBox, SELECTED_CLASS } from "./MachineBox";
import { boxOf, boxPart, litBy, sidePart, type Host, type Lit, type Machine, type Side, type Target } from "./model";

export const FRAME_CLASS = "flex min-w-0 flex-col gap-3.5 rounded-[14px] border-[1.5px] border-ink-2 bg-bg p-2.5 desk:p-3.5";
export const GRID_CLASS =
  "grid auto-rows-[minmax(76px,auto)] grid-cols-3 gap-2 @min-[701px]:auto-rows-[minmax(var(--row),auto)] @min-[701px]:grid-cols-4 @min-[701px]:gap-x-6 @min-[701px]:gap-y-8";
export const LAYOUT_CLASS =
  "relative flex flex-col gap-3 [--row:clamp(88px,calc((100dvh-282px)/var(--rows,4)-32px),116px)] @min-[701px]:grid @min-[701px]:grid-cols-[minmax(84px,1fr)_minmax(0,7fr)_minmax(84px,1fr)] @min-[701px]:gap-x-9";

const partAt = (e: SyntheticEvent) => (e.target as Element).closest<HTMLElement>("[data-lit]")?.dataset.lit ?? null;

const lineName = ({ from, to }: { from: string; to: string }) => `${from} > ${to}`;

function Lines({ wires, broken }: { wires: Wire[]; broken: Set<string> }) {
  return (
    <svg data-lines aria-hidden="true" className="pointer-events-none absolute inset-0 z-[1] hidden size-full overflow-visible @min-[701px]:block">
      {wires.map((w) => (
        <path key={lineName(w)} d={w.d} fill="none" strokeWidth={1.5} className={broken.has(lineName(w)) ? "stroke-destructive" : "stroke-ink-2"} />
      ))}
    </svg>
  );
}

interface SidesProps {
  title: string;
  sides: Side[];
  selected: Target | null;
  lit: Lit | null;
  onOpen: (target: Target) => void;
}

function Sides({ title, sides, selected, lit, onOpen }: SidesProps) {
  if (!sides.length) return <div />;
  const pairs = Array.from({ length: Math.ceil(sides.length / 2) }, (_, i) => sides.slice(i * 2, i * 2 + 2));
  return (
    <div className="flex min-w-0 flex-wrap items-center gap-1.5 @min-[701px]:flex-col @min-[701px]:flex-nowrap @min-[701px]:items-stretch @min-[701px]:gap-8">
      <h3 className="w-full text-meta text-muted-foreground @min-[701px]:-mb-6 @min-[701px]:flex @min-[701px]:h-[70px] @min-[701px]:items-end">{title}</h3>
      {pairs.map((pair) => (
        <div key={pair[0].id} className="contents @min-[701px]:flex @min-[701px]:h-[var(--row)] @min-[701px]:flex-col @min-[701px]:gap-2">
          {pair.map((side) => {
            const part = sidePart(side.id);
            const dim = !!lit && !lit.parts.has(part);
            const chosen = selected?.kind === "side" && selected.id === side.id;
            return (
              <Button
                key={side.id}
                variant="ghost"
                data-part={part}
                data-lit={part}
                aria-current={chosen || undefined}
                onClick={() => onOpen({ kind: "side", id: side.id })}
                className={cn(
                  "relative z-[2] h-11 min-w-0 flex-col items-center justify-center gap-0 rounded-lg border-line bg-bg px-2.5 text-meta leading-4 font-normal text-left whitespace-normal text-ink-2 hover:border-ink-2 hover:bg-bg @min-[701px]:h-10 @min-[701px]:items-start @min-[701px]:px-2",
                  lit && !dim && "border-ink-2 text-ink",
                  side.state === "down" && "border-destructive",
                  dim && "text-muted-foreground",
                  chosen && SELECTED_CLASS
                )}
              >
                {side.name}
                {side.state === "down" && <span className="text-caption leading-[14px] font-medium text-destructive">Not set up</span>}
              </Button>
            );
          })}
        </div>
      ))}
    </div>
  );
}

function HostHead({ host, selected, onOpen }: { host: Host; selected: boolean; onOpen: () => void }) {
  return (
    <Button
      variant="ghost"
      aria-current={selected || undefined}
      onClick={onOpen}
      className={cn(
        "h-auto min-h-11 w-full shrink flex-wrap items-center justify-start gap-x-6 gap-y-1 px-1 py-0.5 text-left whitespace-normal text-ink",
        selected && SELECTED_CLASS
      )}
    >
      <span className="w-full text-title font-semibold desk:w-auto desk:min-w-28">{host.name}</span>
      {host.memory && <HeadBar fill={host.memory} what="memory" />}
      {host.pool && host.memory && <HeadBar fill={host.pool} what="disk" whole />}
      {!host.memory && (
        <span className={cn("text-meta font-normal", host.down ? "text-destructive" : "text-ink-2")}>
          {host.down ? "Not answering" : "Memory and disk can't be read right now"}
        </span>
      )}
    </Button>
  );
}

function SwitchedOff({ names }: { names: string[] }) {
  return (
    <div className="min-h-11 desk:min-h-8">
      {names.length > 0 && (
        <Collapsible className="flex flex-wrap items-center gap-x-2">
          <CollapsibleTrigger className="group flex min-h-11 items-center gap-1 px-1 text-meta text-ink-2 hover:text-ink desk:min-h-8">
            <ChevronRight className="size-3.5 transition-transform group-data-[panel-open]:rotate-90" aria-hidden="true" />
            {names.length} switched off
          </CollapsibleTrigger>
          <CollapsibleContent className="px-1 text-meta text-ink-2 [overflow-wrap:anywhere]">{names.join(", ")}</CollapsibleContent>
        </Collapsible>
      )}
    </div>
  );
}

interface MachineMapProps {
  machine: Machine;
  selected: Target | null;
  onOpen: (target: Target) => void;
}

export function MachineMap({ machine, selected, onOpen }: MachineMapProps) {
  const root = useRef<HTMLDivElement>(null);
  const isMobile = useIsMobile();
  const [pointed, setPointed] = useState<string | null>(null);
  const [focused, setFocused] = useState<string | null>(null);
  const lit = litBy(machine, selected);
  const box = boxOf(machine, selected);
  const pressed = box ? boxPart(box.key) : selected?.kind === "side" ? sidePart(selected.id) : null;
  const active = pointed ?? focused ?? pressed;
  const drawn = machine.links.filter((l) => (active ? l.from === active || l.to === active : l.broken));
  const broken = new Set(drawn.filter((l) => l.broken).map(lineName));
  const names = [...machine.boxes.map((b) => boxPart(b.key)), ...machine.sides.map((s) => sidePart(s.id))].join("\n");
  const joined = drawn.map(lineName).join("\n");
  const map = useMemo(
    () => ({ parts: names.split("\n").map((id) => ({ id, name: id, what: "" })), links: joined ? joined.split("\n") : [] }),
    [names, joined]
  );
  const wires = useWires(root, map);
  const sides = (at: Side["at"]) => machine.sides.filter((s) => s.at === at);
  const largest = [...machine.boxes].sort((a, b) => b.services.length - a.services.length)[0];
  const boxes = isMobile ? [largest, ...machine.boxes.filter((b) => b !== largest)] : machine.boxes;
  const rows = 4 + Math.ceil(machine.boxes.filter((b) => !b.cell).length / 4);

  return (
    <div
      ref={root}
      data-machine
      className={LAYOUT_CLASS}
      style={{ "--rows": rows } as CSSProperties}
      onPointerOver={(e) => e.pointerType === "mouse" && setPointed(partAt(e))}
      onPointerLeave={() => setPointed(null)}
      onFocus={(e) => setFocused(e.target.matches(":focus-visible") ? partAt(e) : null)}
      onBlur={() => setFocused(null)}
    >
      <Sides title="You" sides={sides("you")} selected={selected} lit={lit} onOpen={onOpen} />
      <div className="flex min-w-0 flex-col gap-1">
        <div className={FRAME_CLASS}>
          <HostHead host={machine.host} selected={selected?.kind === "machine"} onOpen={() => onOpen({ kind: "machine" })} />
          <div className={GRID_CLASS}>
            {boxes.map((b) => (
              <MachineBox key={b.key} box={b} stale={machine.stale} selected={selected} lit={lit} onOpen={onOpen} />
            ))}
          </div>
        </div>
        <SwitchedOff names={machine.switchedOff} />
      </div>
      <Sides title="Outside" sides={sides("outside")} selected={selected} lit={lit} onOpen={onOpen} />
      <Lines wires={wires} broken={broken} />
    </div>
  );
}
