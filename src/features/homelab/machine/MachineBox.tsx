import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { useIsMobile } from "@/hooks/useIsMobile";
import { cn } from "@/lib/utils";

import { boxPart, targetOfBox, type Box, type Item, type Lit, type State, type Target, type Tone } from "./model";

const SQUARE_CLASS: Record<State, string> = {
  up: "bg-[color-mix(in_oklab,var(--color-ink-2)_38%,var(--color-surface))]",
  down: "bg-destructive",
  maintenance: "bg-warn",
  unknown: "border border-muted-foreground",
  restarting: "border border-dashed border-warn",
};

const STATE_WORD: Record<State, string> = {
  up: "up",
  down: "down",
  maintenance: "in maintenance",
  unknown: "not checked",
  restarting: "restarting",
};

export const TONE_CLASS: Record<Tone, string> = { err: "text-destructive", warn: "text-warn", quiet: "text-ink-2" };

const EDGE_CLASS: Record<Tone, string> = { err: "border-destructive", warn: "border-warn", quiet: "" };

export const SELECTED_CLASS = "outline-3 outline-offset-2 outline-ink outline-solid";

export function Square({ state, faint, className }: { state: State; faint?: boolean; className?: string }) {
  return <i aria-hidden="true" className={cn("block size-3 shrink-0 rounded-[3px]", SQUARE_CLASS[state], faint && state === "up" && "opacity-40", className)} />;
}

function ServiceSquare({ item, selected, faint, onOpen }: { item: Item; selected: boolean; faint: boolean; onOpen: () => void }) {
  const words = `${item.name}, ${STATE_WORD[item.state]}`;
  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <Button
            variant="ghost"
            size="icon-xs"
            aria-label={words}
            aria-current={selected || undefined}
            onClick={onOpen}
            className="relative z-[1] size-6 rounded-[6px] hover:bg-line"
          />
        }
      >
        <Square state={item.state} faint={faint} className={cn("size-3.5", selected && "outline-2 outline-offset-2 outline-ink outline-solid")} />
      </TooltipTrigger>
      <TooltipContent>{words}</TooltipContent>
    </Tooltip>
  );
}

const NAME_CLASS = cn(
  "h-auto w-full min-w-0 shrink flex-col items-stretch justify-start gap-0.5 rounded-none border-0 p-0 text-left font-normal whitespace-normal text-ink hover:bg-transparent",
  "after:absolute after:inset-0 after:rounded-[10px] focus-visible:ring-0 focus-visible:after:ring-3 focus-visible:after:ring-ring/50",
  "active:not-aria-[haspopup]:translate-none"
);

const COLUMN_CLASS = {
  1: "@min-[701px]:col-start-1",
  2: "@min-[701px]:col-start-2",
  3: "@min-[701px]:col-start-3",
  4: "@min-[701px]:col-start-4",
};
const ROW_CLASS = {
  1: "@min-[701px]:row-start-1",
  2: "@min-[701px]:row-start-2",
  3: "@min-[701px]:row-start-3",
  4: "@min-[701px]:row-start-4",
};

function placeClass({ services, cell }: Box): string {
  const row = cell && ROW_CLASS[cell[1]];
  if (services.length > 2) return cn("col-span-full", row);
  return cn(services.length === 2 && "col-span-2", row, cell && services.length < 2 && COLUMN_CLASS[cell[0]]);
}

interface MachineBoxProps {
  box: Box;
  selected: Target | null;
  lit: Lit | null;
  onOpen: (target: Target) => void;
}

export function MachineBox({ box, selected, lit, onOpen }: MachineBoxProps) {
  const isMobile = useIsMobile();
  const target = targetOfBox(box);
  const part = boxPart(box.key);
  const chosen = !!selected && selected.kind === target.kind && "id" in selected && "id" in target && selected.id === target.id;
  const dim = !!lit && !lit.parts.has(part);
  const several = box.services.length > 1;
  const faint = (s: Item) => !!lit && !lit.services.has(s.id);
  return (
    <div
      data-part={part}
      data-lit={part}
      className={cn(
        "relative z-[2] flex min-h-19 min-w-0 flex-col gap-1.5 rounded-[10px] border border-line bg-surface p-2.5 hover:border-ink-2 desk:p-3",
        placeClass(box),
        lit && !dim && "border-ink-2",
        box.line && EDGE_CLASS[box.line.tone],
        dim && "border-transparent bg-transparent",
        chosen && SELECTED_CLASS
      )}
    >
      <Button variant="ghost" aria-current={chosen || undefined} onClick={() => onOpen(target)} className={NAME_CLASS}>
        <span className={cn("line-clamp-3 text-meta leading-[17px] font-semibold [overflow-wrap:anywhere] @min-[801px]:text-body @min-[801px]:leading-[18px]", dim && "font-normal text-muted-foreground")}>
          {box.name}
        </span>
        {box.line ? (
          <span className={cn("text-caption [overflow-wrap:anywhere]", TONE_CLASS[box.line.tone], box.line.tone === "err" && "font-medium")}>{box.line.text}</span>
        ) : (
          box.state === "up" && <span className="sr-only">up</span>
        )}
      </Button>
      {box.services.length > 0 && (
        <div className={cn("mt-auto flex flex-wrap", several && !isMobile ? "-mx-[5px] -mb-[5px]" : "gap-1.5")}>
          {box.services.map((s) =>
            several && !isMobile ? (
              <ServiceSquare
                key={s.id}
                item={s}
                selected={selected?.kind === "service" && selected.id === s.id}
                faint={faint(s)}
                onOpen={() => onOpen({ kind: "service", id: s.id })}
              />
            ) : (
              <Square key={s.id} state={s.state} faint={faint(s)} />
            )
          )}
        </div>
      )}
    </div>
  );
}
