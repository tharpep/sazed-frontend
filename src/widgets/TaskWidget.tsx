import type { Task } from "@/api/display";
import { cn } from "@/lib/utils";

import { CardAnswer, CardFrame, CardHeader, MoreLine, Num } from "./card/frame";
import { Dot, Pill, StackedMeter, type MeterTone, type Tone } from "./card/marks";
import { plural } from "./card/units";

const ROWS = 4;
const DAY = 86_400_000;

export type Bucket = "late" | "today" | "week" | "later" | "none";

const BUCKETS: { key: Bucket; label: string; tone: MeterTone | null }[] = [
  { key: "late", label: "late", tone: "err" },
  { key: "today", label: "today", tone: "warn" },
  { key: "week", label: "this week", tone: "info" },
  { key: "later", label: "later", tone: "mut" },
  { key: "none", label: "no date", tone: null },
];

const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate());

/** Whole days from today to a Google Tasks due date, whose time part is always midnight UTC and means nothing. */
export function daysUntil(due: string, now: Date): number | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(due);
  if (!m) return null;
  const day = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  return Math.round((day.getTime() - startOfDay(now).getTime()) / DAY);
}

export function bucketOf(task: Pick<Task, "due">, now: Date): Bucket {
  const days = task.due ? daysUntil(task.due, now) : null;
  if (days == null) return "none";
  if (days < 0) return "late";
  if (days === 0) return "today";
  return days < 7 ? "week" : "later";
}

export function dueLabel(task: Pick<Task, "due">, now: Date): { text: string; tone?: Tone } | null {
  const days = task.due ? daysUntil(task.due, now) : null;
  if (days == null) return null;
  if (days < 0) return { text: `${plural(-days, "day", "days")} late`, tone: "err" };
  if (days === 0) return { text: "today", tone: "warn" };
  const day = new Date(now.getFullYear(), now.getMonth(), now.getDate() + days);
  return { text: day.toLocaleDateString("en-GB", days < 7 ? { weekday: "short" } : { day: "numeric", month: "short" }) };
}

/** Open tasks, most urgent first: late, then by due date, then undated in the order given. */
export function byUrgency(tasks: readonly Task[], now: Date): Task[] {
  const key = (t: Task) => (t.due ? (daysUntil(t.due, now) ?? Infinity) : Infinity);
  return tasks.filter((t) => t.status !== "completed").sort((a, b) => key(a) - key(b));
}

/** Tasks due: an answer, one bar of late, today, this week, later and undated, the most urgent rows, then a count. */
export function TaskWidget({ tasks, count, now: fixed }: { tasks: Task[]; count: number; now?: number }) {
  const now = new Date(fixed ?? Date.now());
  const open = byUrgency(tasks, now);
  const done = tasks.length - open.length;
  const total = open.length + Math.max(0, count - tasks.length);
  const counts = Object.fromEntries(BUCKETS.map((b) => [b.key, open.filter((t) => bucketOf(t, now) === b.key).length])) as Record<Bucket, number>;
  const lists = [...new Set(open.map((t) => t.list_name))];
  const shown = open.slice(0, ROWS);
  const rest = BUCKETS.map((b) => [b, open.slice(ROWS).filter((t) => bucketOf(t, now) === b.key).length] as const).filter(([, n]) => n > 0);
  const more = total - shown.length;

  const urgent = counts.late + counts.today;
  let answer = "No tasks due";
  let tail: string | undefined = done > 0 ? `${done} done` : undefined;
  if (urgent > 0) {
    answer = `${urgent} for today`;
    tail = counts.late > 0 ? `${counts.late} of them late` : undefined;
  } else if (total > 0) {
    answer = "Nothing due today";
    tail = counts.week > 0 ? `${counts.week} this week` : undefined;
  }

  return (
    <CardFrame>
      <CardHeader right={total > 0 ? `${total} open` : undefined}>Tasks{lists.length === 1 ? ` · ${lists[0]}` : ""}</CardHeader>
      <CardAnswer tail={tail}>
        {answer}
      </CardAnswer>
      {open.length > 0 && (
        <>
          <StackedMeter thick parts={BUCKETS.filter((b) => b.tone && counts[b.key]).map((b) => ({ share: counts[b.key] / open.length, tone: b.tone! }))} />
          <div className="mt-1 mb-1.5 flex flex-wrap gap-x-3 text-caption text-card-ink-3">
            {BUCKETS.filter((b) => counts[b.key]).map((b) => (
              <span key={b.key} className="inline-flex items-center gap-1" data-bucket={b.key}>
                {b.tone === "mut" ? <span className="inline-block size-2 rounded-full bg-card-ink-3/60" /> : b.tone ? <Dot tone={b.tone} /> : <span className="inline-block size-2 rounded-full border border-card-line-2" />}
                {b.label} <Num>{counts[b.key]}</Num>
              </span>
            ))}
          </div>
        </>
      )}
      {shown.map((task, i) => {
        const due = dueLabel(task, now);
        return (
          <div key={task.id} title={task.title} className={cn("flex min-w-0 items-center gap-2.5 py-[5px]", i > 0 && "border-t border-card-line")}>
            <span className="min-w-0 flex-1 truncate">{task.title}</span>
            {due && <Pill tone={due.tone}>{due.text}</Pill>}
          </div>
        );
      })}
      {more > 0 && <MoreLine>{[`+${more} more`, ...rest.map(([b, n]) => `${n} ${b.label}`)].join(" · ")}</MoreLine>}
    </CardFrame>
  );
}
