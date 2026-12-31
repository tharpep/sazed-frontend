import type { ReactNode } from "react";
import { CalendarDays, History, ListTodo, SquareKanban } from "lucide-react";

import { EmptyState, ListRow, Note } from "@/components/system";
import { toneDot, type Tone } from "@/components/system/tone";
import { Button } from "@/components/ui/button";
import { BackSaid } from "@/features/returns/BackRow";
import { cn } from "@/lib/utils";

import { downLine, missedLine, missedSince, secondLine, staleText, waitingLine, type Missing } from "./morning";
import type { Open } from "./targets";
import type { Morning } from "./useMorning";

export const TAP_CLASS = "h-11 desk:h-8";

const KIND_ICON = { task: ListTodo, event: CalendarDays, card: SquareKanban };

interface RowProps {
  morning: Morning;
  onOpen: Open;
}

const Dot = ({ tone }: { tone: Tone }) => <span aria-hidden="true" className={cn("ml-1 size-2 rounded-full", toneDot[tone])} />;

const Title = ({ children }: { children: ReactNode }) => <span className="line-clamp-2">{children}</span>;

export function DownRow({ morning, onOpen }: RowProps) {
  const down = morning.lines?.down ?? [];
  if (down.length === 0) return null;
  const line = downLine(down);
  return <ListRow wrap leading={<Dot tone="err" />} title={line.title} description={line.description} onClick={() => onOpen({ kind: "down" })} />;
}

export function TryAgain({ morning }: { morning: Morning }) {
  return (
    <Button variant="outline" className={TAP_CLASS} disabled={morning.trying} onClick={() => void morning.load()}>
      Try again
    </Button>
  );
}

export function MissingRow({ morning, source }: { morning: Morning; source: keyof Missing }) {
  const title = morning.lines?.missing[source];
  if (!title) return null;
  return <ListRow wrap leading={<Dot tone="warn" />} title={title} action={<TryAgain morning={morning} />} />;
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
      title={<span className="line-clamp-3">{line.title}</span>}
      description={<span className="block truncate">{line.description}</span>}
      onClick={open}
      action={
        <Button className={TAP_CLASS} onClick={open}>
          Answer
        </Button>
      }
    />
  );
}

const SLOT = {
  first: { box: "h-[104px]", title: "line-clamp-2 text-title font-semibold", second: "line-clamp-2" },
  small: { box: "h-[82px] desk:h-[62px]", title: "line-clamp-2 desk:line-clamp-1", second: "block truncate" },
};

interface PriorityRowProps extends RowProps {
  index: number;
  slot: keyof typeof SLOT;
}

export function PriorityRow({ morning, onOpen, index, slot }: PriorityRowProps) {
  const priority = morning.priorities[index];
  if (!priority) return null;
  const Icon = KIND_ICON[priority.kind];
  const look = SLOT[slot];
  return (
    <div className={cn("[&>*]:h-full [&>*]:items-center", look.box)}>
      <ListRow
        wrap
        leading={<Icon aria-hidden="true" className="text-muted-foreground" />}
        title={<span className={look.title}>{priority.title}</span>}
        description={<span className={look.second}>{secondLine(priority)}</span>}
        onClick={() => onOpen({ kind: "priority", key: priority.key })}
        action={
          morning.next ? (
            <Button
              variant="ghost"
              className={TAP_CLASS}
              disabled={morning.swapping}
              aria-label={`Swap: ${priority.title}`}
              onClick={() => morning.swap(priority.key)}
            >
              Swap
            </Button>
          ) : undefined
        }
      />
    </div>
  );
}

export function MissedRow({ morning, onOpen }: RowProps) {
  if (!morning.lines) return null;
  if (morning.lines.missing.since) return <MissingRow morning={morning} source="since" />;
  const { digest, unloaded } = morning.record;
  const line = missedLine(morning.lines.brief, digest);
  return (
    <ListRow
      wrap
      leading={<History aria-hidden="true" className={line.failed > 0 ? "text-err" : "text-muted-foreground"} />}
      title={line.title}
      description={
        unloaded && !line.any
          ? "What Sazed did on its own didn't load."
          : missedSince(morning.lines.brief, digest, morning.since, morning.marked, morning.now)
      }
      onClick={line.any ? () => onOpen({ kind: "missed" }) : undefined}
    />
  );
}

export function DatedRow({ morning, onOpen }: RowProps) {
  const dated = morning.lines?.dated ?? [];
  if (morning.lines?.missing.dated) return <MissingRow morning={morning} source="dated" />;
  if (dated.length === 0) return null;
  const [first, ...later] = dated;
  return (
    <ListRow
      wrap
      leading={<CalendarDays aria-hidden="true" className="text-muted-foreground" />}
      title={
        <Title>
          <span className="tabular-nums">{first.clock}</span> {first.title}
        </Title>
      }
      description={first.place ?? undefined}
      meta={later.length > 0 ? `${later.length} more today` : undefined}
      onClick={() => onOpen({ kind: "dated" })}
    />
  );
}

export function SwapNote({ morning }: { morning: Morning }) {
  const { lastSwap, staleSince, swapProblem } = morning;
  return (
    <div role="status" className="mr-(--capture-space) flex min-h-11 flex-col justify-center">
      <BackSaid state={morning.back} />
      {staleSince && (
        <div className="flex min-h-11 items-center gap-2 pl-3 md:pl-4">
          <span className="min-w-0 flex-1 text-meta text-warn">{staleText(staleSince, morning.now)}</span>
          <TryAgain morning={morning} />
        </div>
      )}
      {swapProblem && <p className="flex min-h-11 items-center pl-3 text-meta text-warn md:pl-4">{swapProblem}</p>}
      {lastSwap && (
        <div className="flex min-h-11 items-center gap-2 pl-3 md:pl-4">
          <span className="line-clamp-2 min-w-0 flex-1 text-meta text-ink-2">
            {lastSwap.title ? `Back tomorrow: ${lastSwap.title}` : "You swapped one out today."}
          </span>
          <Button variant="outline" className={TAP_CLASS} disabled={morning.swapping} onClick={morning.undo}>
            Undo
          </Button>
        </div>
      )}
    </div>
  );
}

export function EmptyMorning({ morning }: { morning: Morning }) {
  if (!morning.lines?.complete) return null;
  return (
    <EmptyState title="Nothing is lined up for today">
      Three priorities show here once you rank a card, or a task is due today.
      {morning.lines.dated.length === 0 && " No appointments today."}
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
      <Note tone="err" lead="Couldn't load today." role="alert" className="w-full">
        Sazed didn't answer.
      </Note>
      <Button variant="outline" className={TAP_CLASS} disabled={morning.trying} onClick={() => void morning.load()}>
        {morning.trying ? "Trying…" : "Try again"}
      </Button>
    </div>
  );
}
