import { useState } from "react";
import { Bell, BookOpen, Brain, Calendar, Globe, LayoutGrid, Library, ListChecks, Mail, PenLine, Terminal, Users, Wallet, Wrench } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Glyph } from "@/features/projects/map/Glyph";
import type { Look } from "@/features/projects/map/words";
import { cn } from "@/lib/utils";

import { BEFORE, blocksOf, currentPart, linesOf, plural, type Block, type Mark, type Place, type Step, type Trail } from "./model";

const PLACE_ICON: Record<Place, typeof Bell> = {
  look: BookOpen,
  change: PenLine,
  run: Terminal,
  web: Globe,
  helper: Users,
  board: LayoutGrid,
  calendar: Calendar,
  email: Mail,
  tasks: ListChecks,
  notes: Library,
  memory: Brain,
  money: Wallet,
  phone: Bell,
  other: Wrench,
};

const SQUARE: Record<Mark, string> = {
  done: "bg-muted-foreground/60",
  now: "bg-primary animate-pulse motion-reduce:animate-none",
  failed: "bg-err",
  asks: "bg-warn",
  next: "border border-muted-foreground/60",
};
const SEGMENT: Record<Mark, string> = { ...SQUARE, next: "bg-line" };
const LOOK: Record<Mark, Look> = { done: "done", now: "in_flight", failed: "blocked", asks: "needs_me", next: "planned" };
const BOX: Record<Mark, string> = {
  done: "border-line bg-surface",
  now: "border-primary bg-surface",
  failed: "border-err bg-surface",
  asks: "border-warn bg-warn/10",
  next: "border-dashed border-line bg-bg min-h-11",
};
const LIT: Record<Mark, string> = { done: "", now: "font-medium text-primary", failed: "font-medium text-err", asks: "font-medium text-warn", next: "text-muted-foreground" };

function Square({ mark, className }: { mark: Mark; className?: string }) {
  return (
    <i
      className={cn(
        "block size-[7px] shrink-0 rounded-[2px] transition-[scale,opacity] duration-[250ms] ease-[cubic-bezier(0.16,1,0.3,1)] motion-reduce:transition-none starting:scale-[0.2] starting:opacity-0",
        SQUARE[mark],
        className
      )}
    />
  );
}

const LINE_SQUARES = 32;

export function TrailLine({ run, className, quiet }: { run: Trail; className?: string; quiet?: boolean }) {
  const label = run.plan ? `Step ${currentPart(run.plan) + 1} of ${run.plan.length}` : plural(run.steps.length, "step");
  const named = quiet ? { "aria-hidden": true as const } : { role: "img", "aria-label": label };
  if (run.plan)
    return (
      <span {...named} className={cn("grid auto-cols-fr grid-flow-col gap-[3px]", className)}>
        {blocksOf(run).filter((b) => b.id !== BEFORE).map((b) => (
          <i key={b.id} className={cn("block h-1.5 min-w-0 rounded-[3px] transition-colors duration-500", SEGMENT[b.mark])} />
        ))}
      </span>
    );
  const blocks = blocksOf(run);
  const total = run.steps.length;
  if (total > LINE_SQUARES)
    return (
      <span {...named} className={cn("flex h-1.5 min-w-24 gap-[3px]", className)}>
        {blocks.map((b) => (
          <i
            key={b.id}
            className={cn("block h-1.5 min-w-1 rounded-[2px]", b.mark === "now" ? SQUARE.now : b.steps.every((s) => s.mark === "failed") ? SQUARE.failed : SQUARE.done)}
            style={{ flexGrow: b.steps.length, flexBasis: 0 }}
          />
        ))}
      </span>
    );
  return (
    <span {...named} className={cn("flex min-w-0 items-center gap-[7px] overflow-hidden", className)}>
      {blocks.map((b) => (
        <span key={b.id} className="flex gap-[2px]">
          {b.steps.map((s) => (
            <Square key={s.id} mark={s.mark} className="size-1.5" />
          ))}
        </span>
      ))}
    </span>
  );
}

const BOX_SQUARES = 24;

function Amount({ steps, most }: { steps: Step[]; most: number }) {
  if (most <= BOX_SQUARES)
    return (
      <span aria-hidden="true" className="flex flex-wrap gap-[3px]">
        {steps.map((s) => (
          <Square key={s.id} mark={s.mark} />
        ))}
      </span>
    );
  const failed = steps.filter((s) => s.mark === "failed").length;
  const live = steps[steps.length - 1]?.mark === "now";
  return (
    <span aria-hidden="true" className="flex h-[7px] w-full gap-[3px]">
      <i className="flex overflow-hidden rounded-[2px] bg-muted-foreground/60 transition-[width] duration-500" style={{ width: `${(steps.length / most) * 90}%` }}>
        <i className="bg-err" style={{ width: `${(failed / steps.length) * 100}%` }} />
      </i>
      {live && <Square mark="now" />}
    </span>
  );
}

function BlockBox({ block, most, open, ringed, ended, onOpen }: { block: Block; most: number; open: boolean; ringed: boolean; ended: boolean; onOpen: () => void }) {
  const Icon = block.place && PLACE_ICON[block.place];
  const failed = block.steps.filter((s) => s.mark === "failed").length;
  return (
    <Button
      variant="outline"
      disabled={block.mark === "next"}
      aria-expanded={block.mark === "next" ? undefined : open}
      onClick={onOpen}
      className={cn(
        "h-auto min-h-14 min-w-0 shrink flex-col items-start justify-start gap-1.5 rounded-[10px] px-2.5 py-2 text-left font-normal whitespace-normal text-ink disabled:opacity-100",
        BOX[block.mark],
        ringed && "outline-2 outline-offset-2 outline-ink outline-solid"
      )}
    >
      <span className={cn("flex w-full items-start gap-1.5 text-meta leading-[18px]", LIT[block.mark])}>
        {block.n !== undefined && <Glyph look={LOOK[block.mark]} n={block.mark === "done" ? undefined : block.n} className="-mt-0.5" />}
        {Icon && <Icon aria-hidden="true" className="mt-0.5 size-3.5 shrink-0" />}
        <span className="line-clamp-3 min-w-0 [overflow-wrap:anywhere]">{block.title}</span>
        {block.steps.length > 0 && <span className="ml-auto pl-1 font-mono text-caption font-normal text-muted-foreground tabular-nums">{block.steps.length}</span>}
      </span>
      {block.about && <span className="w-full truncate text-caption text-ink-2">{block.about}</span>}
      {block.steps.length > 0 && <Amount steps={block.steps} most={most} />}
      {failed > 0 && <span className="text-caption text-err">{block.mark === "done" && !ended ? `${failed} didn't work, then it went on` : `${failed} didn't work`}</span>}
    </Button>
  );
}

const LINES_SHOWN = 5;
const FEW_STEPS = 6;
const LINE_MARK: Partial<Record<Mark, string>> = { now: "text-primary", failed: "text-err", asks: "text-warn" };

const clockOf = (at: string) => new Date(at).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });

function Lines({ steps, icons }: { steps: Step[]; icons?: boolean }) {
  const [all, setAll] = useState(false);
  const lines = linesOf(steps);
  const shown = all || lines.length <= LINES_SHOWN + 1 ? lines : lines.slice(-LINES_SHOWN);
  const hidden = lines.length - shown.length;
  return (
    <div className="flex flex-col rounded-[10px] bg-raised/60 px-3 py-2">
      {hidden > 0 && (
        <Button variant="ghost" size="sm" onClick={() => setAll(true)} className="-mx-2 h-11 justify-start px-2 text-meta font-normal text-ink-2 desk:h-7">
          {plural(hidden, "earlier step")}
        </Button>
      )}
      <ol className="flex flex-col gap-1">
        {shown.map((l) => {
          const Icon = PLACE_ICON[l.place];
          return (
            <li key={l.id} className={cn("grid gap-x-2 text-meta", icons ? "grid-cols-[14px_minmax(0,1fr)_auto]" : "grid-cols-[minmax(0,1fr)_auto]")}>
              {icons && <Icon aria-hidden="true" className="mt-0.5 size-3.5 text-muted-foreground" />}
              <span className={cn("[overflow-wrap:anywhere]", LINE_MARK[l.mark])}>
                {l.words}
                {l.times > 1 && <span className="text-muted-foreground">{` ${l.times} times`}</span>}
                {(l.note || l.mark === "failed") && <span className="block text-caption text-err">{l.note || "Didn't work"}</span>}
              </span>
              {l.at && <span className="pt-px text-caption text-muted-foreground tabular-nums">{l.mark === "now" ? "now" : clockOf(l.at)}</span>}
            </li>
          );
        })}
      </ol>
    </div>
  );
}

export function TrailMap({ run }: { run: Trail }) {
  const blocks = blocksOf(run);
  const most = Math.max(...blocks.map((b) => b.steps.length));
  const going = blocks.filter((b) => b.mark === "now" || b.mark === "asks" || b.mark === "failed");
  const lit = going[run.plan ? going.length - 1 : 0]?.id ?? null;
  const [picked, setPicked] = useState<string | null | undefined>(undefined);
  const chosen = picked ? blocks.find((b) => b.steps.some((s) => s.id === picked)) : undefined;
  const open = picked === null ? undefined : (chosen ?? blocks.find((b) => b.id === lit && b.steps.length > 0));
  if (!run.plan && run.steps.length <= FEW_STEPS) return run.steps.length ? <Lines steps={run.steps} icons /> : null;
  return (
    <div className="flex flex-col gap-3">
      <div className="grid grid-cols-[repeat(auto-fill,minmax(150px,1fr))] items-stretch gap-2">
        {blocks.map((b) => (
          <BlockBox key={b.id} block={b} most={most} open={b.id === open?.id} ringed={b.id === chosen?.id} ended={run.state === "failed"} onOpen={() => setPicked(b.id === open?.id ? null : b.steps[b.steps.length - 1]?.id)} />
        ))}
      </div>
      {open && <Lines key={chosen ? picked : open.id} steps={open.steps} />}
    </div>
  );
}
