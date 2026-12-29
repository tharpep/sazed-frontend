import type { ReactNode } from "react";
import { CalendarDays, History, ListTodo, SquareKanban } from "lucide-react";

import { EmptyState, ListRow, Note } from "@/components/system";
import { toneDot, type Tone } from "@/components/system/tone";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

import { downLine, hhmm, missedLine, sinceText, waitingLine } from "./model";
import type { OpenPanel } from "./panel";
import type { Morning } from "./useMorning";

export const TAP_CLASS = "h-11 desk:h-8";

const KIND_ICON = { task: ListTodo, event: CalendarDays, card: SquareKanban };

interface RowProps {
  morning: Morning;
  onOpen: OpenPanel;
}

const Dot = ({ tone }: { tone: Tone }) => <span aria-hidden="true" className={cn("ml-1 size-2 rounded-full", toneDot[tone])} />;

const Title = ({ children }: { children: ReactNode }) => <span className="line-clamp-2">{children}</span>;

export function DownRow({ morning, onOpen }: RowProps) {
  const down = morning.lines?.down ?? [];
  if (down.length === 0) return null;
  const line = downLine(down);
  return <ListRow wrap leading={<Dot tone="err" />} title={line.title} description={line.description} onClick={() => onOpen({ kind: "down" })} />;
}

export function UnknownRow({ morning }: { morning: Morning }) {
  const unknown = morning.lines?.unknown;
  if (!unknown) return null;
  return (
    <ListRow
      wrap
      leading={<Dot tone="warn" />}
      title={unknown}
      description="Something may be missing from these lines."
      action={
        <Button variant="outline" className={TAP_CLASS} disabled={morning.trying} onClick={() => void morning.load()}>
          Try again
        </Button>
      }
    />
  );
}

export function WaitingRow({ morning, onOpen }: RowProps) {
  const waiting = morning.lines?.waiting ?? [];
  if (waiting.length === 0) return null;
  const line = waitingLine(waiting);
  const open = () => onOpen({ kind: "waiting" });
  return (
    <ListRow
      wrap
      leading={<Dot tone="warn" />}
      title={<Title>{line.title}</Title>}
      description={line.description}
      onClick={open}
      action={
        <Button className={TAP_CLASS} onClick={open}>
          Answer
        </Button>
      }
    />
  );
}

export function PriorityRow({ morning, onOpen, index, swap }: RowProps & { index: number; swap: boolean }) {
  const priority = morning.priorities[index];
  if (!priority) return null;
  const Icon = KIND_ICON[priority.kind];
  return (
    <ListRow
      wrap
      leading={<Icon aria-hidden="true" className="text-muted-foreground" />}
      title={<Title>{priority.title}</Title>}
      description={priority.why}
      onClick={() => onOpen({ kind: "priority", index })}
      action={
        swap && morning.next ? (
          <Button variant="ghost" className={TAP_CLASS} aria-label={`Swap: ${priority.title}`} onClick={() => morning.swap(index)}>
            Swap
          </Button>
        ) : undefined
      }
    />
  );
}

export function MissedRow({ morning, onOpen }: RowProps) {
  if (!morning.lines) return null;
  const line = missedLine(morning.lines.brief);
  return (
    <ListRow
      wrap
      leading={<History aria-hidden="true" className={line.failed > 0 ? "text-err" : "text-muted-foreground"} />}
      title={line.title}
      description={sinceText(morning.since, morning.now)}
      onClick={line.any ? () => onOpen({ kind: "missed" }) : undefined}
    />
  );
}

export function DatedRow({ morning, onOpen }: RowProps) {
  const dated = morning.lines?.dated ?? [];
  if (dated.length === 0) return null;
  const [first, ...later] = dated;
  return (
    <ListRow
      wrap
      leading={<CalendarDays aria-hidden="true" className="text-muted-foreground" />}
      title={<Title>{first.line}</Title>}
      description={first.note ?? undefined}
      meta={later.length > 0 ? `${later.length} more today` : undefined}
      onClick={() => onOpen({ kind: "dated" })}
    />
  );
}

export function SwapNote({ morning }: { morning: Morning }) {
  const { lastSwap, stale } = morning;
  return (
    <div role="status" className="flex min-h-11 flex-col justify-center">
      {stale && (
        <div className="flex min-h-11 items-center gap-2 pl-3 md:pl-4">
          <span className="min-w-0 flex-1 text-meta text-warn">Couldn't refresh. These lines are from {hhmm(stale)}.</span>
          <Button variant="outline" className={TAP_CLASS} disabled={morning.trying} onClick={() => void morning.load()}>
            Try again
          </Button>
        </div>
      )}
      {lastSwap && (
        <div className="flex min-h-11 items-center gap-2 pl-3 md:pl-4">
          <span className="line-clamp-2 min-w-0 flex-1 text-meta text-ink-2">Swapped out: {lastSwap.out.title}</span>
          <Button variant="outline" className={TAP_CLASS} onClick={morning.undo}>
            Undo
          </Button>
        </div>
      )}
    </div>
  );
}

export function EmptyMorning() {
  return (
    <EmptyState title="Nothing is lined up for today">
      Three priorities show here once a card on the board has a number, or a task is due today.
    </EmptyState>
  );
}

const LOADING_ROWS = [0, 1, 2, 3, 4];

export function LoadingLines({ first }: { first?: string }) {
  return (
    <div className="flex flex-col divide-y divide-line overflow-hidden rounded-lg border border-line bg-surface">
      <span role="status" className="sr-only">
        Loading today's lines
      </span>
      {LOADING_ROWS.map((row) => (
        <div key={row} aria-hidden="true" className={cn("flex h-16 flex-col justify-center gap-2 px-4", row === 0 && first)}>
          <span className="h-3 w-3/5 rounded bg-raised" />
          <span className="h-2.5 w-2/5 rounded bg-raised" />
        </div>
      ))}
    </div>
  );
}

export function LoadFailed({ morning }: { morning: Morning }) {
  return (
    <div className="flex flex-col items-start gap-3">
      <Note tone="err" lead="Couldn't load today's lines." role="alert" className="w-full">
        Sazed didn't answer. Nothing is lost.
      </Note>
      <Button variant="outline" className={TAP_CLASS} disabled={morning.trying} onClick={() => void morning.load()}>
        {morning.trying ? "Trying…" : "Try again"}
      </Button>
    </div>
  );
}
