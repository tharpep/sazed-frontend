import type { UpcomingPayment } from "../api/display";
import { cn } from "@/lib/utils";

import { CardFrame, CardHeader, MoreLine, Num } from "./card/frame";

const ROWS = 2;
const DAY = 86_400_000;

function formatAmount(amount: number): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(amount);
}

/** "Today", "Tomorrow" or "Dec 9" for a YYYY-MM-DD due date, read in local time. */
export function dueDay(dateStr: string, now: Date): string {
  const d = new Date(dateStr + "T00:00:00");
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const diff = d.getTime() - today.getTime();
  if (diff <= 0) return "Today";
  if (diff <= DAY) return "Tomorrow";
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

/** Upcoming payments: the next two with amount and due day, then "+N more". */
export function FinanceWidget({ upcoming, now: fixed }: { upcoming: UpcomingPayment[]; now?: number }) {
  const now = new Date(fixed ?? Date.now());
  const shown = upcoming.slice(0, ROWS);
  const more = upcoming.length - shown.length;
  return (
    <CardFrame>
      <CardHeader right={upcoming.length > 0 ? <><Num>{upcoming.length}</Num> due</> : undefined}>Upcoming payments</CardHeader>
      {shown.length === 0 ? (
        <div className="text-card-ink-3">Nothing due this week</div>
      ) : (
        shown.map((p, i) => (
          <div key={`${p.name}-${i}`} title={p.name} className={cn("flex min-w-0 flex-col py-[5px]", i > 0 && "border-t border-card-line")}>
            <span className="truncate">{p.name}</span>
            <span className="flex items-baseline gap-2 text-caption text-card-ink-3">
              <Num className="text-card-ink-2">{formatAmount(p.amount)}</Num>
              {dueDay(p.due_date, now)}
            </span>
          </div>
        ))
      )}
      {more > 0 && <MoreLine>+{more} more</MoreLine>}
    </CardFrame>
  );
}
