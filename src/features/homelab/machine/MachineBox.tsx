import { Button } from "@/components/ui/button";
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

const stateWord = (state: State, stale: boolean) => (state === "up" && stale ? "was up at the last check" : STATE_WORD[state]);

export const TONE_CLASS: Record<Tone, string> = { err: "text-destructive", warn: "text-warn", quiet: "text-ink-2" };

const EDGE_CLASS: Record<Tone, string> = { err: "border-destructive", warn: "border-warn", quiet: "" };

export const SELECTED_CLASS = "outline-3 outline-offset-2 outline-ink outline-solid";

export function Square({ state }: { state: State }) {
  return <i aria-hidden="true" className={cn("block size-3 shrink-0 rounded-[3px]", SQUARE_CLASS[state])} />;
}

function NamedService({ item, stale, selected, hit, onOpen }: { item: Item; stale: boolean; selected: boolean; hit: boolean | null; onOpen: () => void }) {
  return (
    <Button
      variant="ghost"
      aria-label={`${item.name}, ${stateWord(item.state, stale)}`}
      aria-current={selected || undefined}
      onClick={onOpen}
      className={cn(
        "relative z-[1] h-6 min-w-0 gap-1.5 rounded-[6px] px-1.5 text-meta font-normal text-ink-2 hover:bg-line hover:text-ink",
        hit === true && "text-ink",
        hit === false && "text-muted-foreground",
        item.state === "down" && "font-medium text-destructive hover:text-destructive",
        item.state === "restarting" && "text-warn hover:text-warn",
        selected && SELECTED_CLASS
      )}
    >
      <Square state={item.state} />
      <span className="truncate">{item.name}</span>
    </Button>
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
  const wide = services.length > 2 ? 4 : Math.max(services.length, 1);
  const fits = cell && wide <= (cell[2] ?? 1);
  return cn(wide === 4 && "col-span-full", wide === 2 && "col-span-2", fits && ROW_CLASS[cell[1]], fits && wide === 1 && COLUMN_CLASS[cell[0]]);
}

interface MachineBoxProps {
  box: Box;
  stale: boolean;
  selected: Target | null;
  lit: Lit | null;
  onOpen: (target: Target) => void;
}

export function MachineBox({ box, stale, selected, lit, onOpen }: MachineBoxProps) {
  const isMobile = useIsMobile();
  const target = targetOfBox(box);
  const part = boxPart(box.key);
  const chosen = !!selected && selected.kind === target.kind && "id" in selected && "id" in target && selected.id === target.id;
  const dim = !!lit && !lit.parts.has(part);
  const several = box.services.length > 1;
  return (
    <div
      data-part={part}
      data-lit={part}
      className={cn(
        "relative z-[2] flex min-h-19 min-w-0 flex-col gap-1.5 rounded-[10px] border border-line bg-surface p-2.5 hover:border-ink-2 desk:p-3",
        placeClass(box),
        lit && !dim && "border-ink-2",
        box.line && EDGE_CLASS[box.line.tone],
        chosen && SELECTED_CLASS
      )}
    >
      <Button variant="ghost" aria-current={chosen || undefined} onClick={() => onOpen(target)} className={NAME_CLASS}>
        <span className={cn("line-clamp-3 text-meta leading-[17px] font-semibold [overflow-wrap:anywhere] @min-[801px]:text-body @min-[801px]:leading-[18px]", dim && "text-ink-2")}>
          {box.name}
        </span>
        {box.line ? (
          <span className={cn("text-caption [overflow-wrap:anywhere]", TONE_CLASS[box.line.tone], box.line.tone === "err" && "font-medium", dim && box.line.tone === "quiet" && "text-muted-foreground")}>{box.line.text}</span>
        ) : (
          box.state === "up" && <span className="sr-only">{stateWord("up", stale)}</span>
        )}
      </Button>
      {several && (
        <div className={cn("mt-auto flex flex-wrap", isMobile ? "gap-1.5" : "-mx-1.5 -mb-1 gap-x-2 gap-y-0.5")}>
          {box.services.map((s) =>
            !isMobile ? (
              <NamedService
                key={s.id}
                item={s}
                stale={stale}
                selected={selected?.kind === "service" && selected.id === s.id}
                hit={lit && lit.services.has(s.id)}
                onOpen={() => onOpen({ kind: "service", id: s.id })}
              />
            ) : (
              <Square key={s.id} state={s.state} />
            )
          )}
        </div>
      )}
    </div>
  );
}
