import { useEffect, useState, type ReactNode } from "react";
import { Bar, BarChart, XAxis, YAxis } from "recharts";

import { fetchDue, type DueDetail, type DueView } from "@/api/finance";
import { Facts } from "@/components/system";
import { Button } from "@/components/ui/button";
import { ChartContainer, type ChartConfig } from "@/components/ui/chart";
import { FinanceSheet } from "./FinanceSheet";
import { Amount } from "./Masked";
import { cadenceLabel, dueInDays, shortDate } from "./model";
import { inDays } from "./parts";

const CONFIG = {
  paid: { label: "Charged", color: "var(--color-ink-2)" },
  next: { label: "Next", color: "var(--color-primary)" },
} satisfies ChartConfig;
const SHEET_BUTTON_CLASS = "h-11 text-meta md:h-8";

interface Past {
  date: string;
  amount: number | null;
}

function pastAmounts(history: DueView[]): Past[] {
  return [...history]
    .sort((a, b) => a.due_date.localeCompare(b.due_date))
    .map((h) => ({ date: h.due_date, amount: h.amount ?? h.statement_balance }));
}

function ChargeChart({ past, next }: { past: Past[]; next: number | null }) {
  const data: { date: string; paid?: number; next?: number }[] = past.flatMap((p) =>
    p.amount === null ? [] : [{ date: shortDate(p.date), paid: p.amount }]
  );
  if (next !== null) data.push({ date: "next", next });
  return (
    <ChartContainer
      config={CONFIG}
      initialDimension={{ width: 340, height: 64 }}
      className="aspect-auto h-16 w-full"
      role="img"
      aria-label="Past charges and the next one"
    >
      <BarChart data={data} margin={{ top: 4, right: 0, bottom: 0, left: 0 }} barCategoryGap="28%">
        <XAxis dataKey="date" tickLine={false} axisLine={{ stroke: "var(--color-line)" }} interval={0} className="font-mono" />
        <YAxis hide domain={[0, "dataMax"]} />
        <Bar dataKey="paid" stackId="a" fill="var(--color-paid)" radius={2} isAnimationActive={false} />
        <Bar dataKey="next" stackId="a" fill="var(--color-next)" radius={2} isAnimationActive={false} />
      </BarChart>
    </ChartContainer>
  );
}

function payment(due: DueView) {
  if (due.scheduled_amount !== null) {
    return (
      <>
        <Amount value={due.scheduled_amount} className="text-meta" />
        {due.scheduled_on && ` on ${shortDate(due.scheduled_on)}`}
      </>
    );
  }
  return due.autopay ? "Autopay" : "None seen";
}

function Body({ detail, today }: { detail: DueDetail; today: string }) {
  const { due } = detail;
  const past = pastAmounts(detail.history);
  const charted = past.filter((p) => p.amount !== null);
  const facts: [string, ReactNode][] = [["Cadence", cadenceLabel(due)]];
  if (due.kind === "statement") {
    facts.push(
      ["Statement", <Amount key="balance" value={due.statement_balance} className="text-meta" />],
      ["Minimum", <Amount key="min" value={due.minimum_due} className="text-meta" />],
      ["Payment", payment(due)]
    );
  }
  return (
    <>
      <div className="flex flex-col gap-0.5">
        <Amount value={due.amount} approx={due.approx} none="amount not known" className="self-start text-heading text-ink" />
        <span className="text-meta text-ink-2">
          {shortDate(due.due_date)}, {inDays(dueInDays(due, today))}
        </span>
      </div>

      <Facts rows={facts} />

      {past.length > 0 && (
        <section className="flex flex-col gap-2">
          <h3 className="text-meta font-medium text-ink">Last amounts</h3>
          {past.length >= 2 && charted.length >= 2 && (
            <ChargeChart past={past} next={due.kind === "statement" ? null : due.amount} />
          )}
          <div className="grid grid-cols-[3.25rem_minmax(0,1fr)] gap-x-2.5 gap-y-1 text-meta">
            {past
              .slice(-4)
              .reverse()
              .map((p) => (
                <div key={p.date} className="contents">
                  <span className="font-mono text-caption text-muted-foreground">{shortDate(p.date)}</span>
                  <Amount value={p.amount} none="amount not known" className="justify-self-end text-meta text-ink" />
                </div>
              ))}
          </div>
        </section>
      )}
    </>
  );
}

interface Loaded {
  id: string;
  detail?: DueDetail;
  error?: string;
}

interface BillSheetProps {
  dueId: string | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  today: string;
}

export function BillSheet({ dueId, open, onOpenChange, today }: BillSheetProps) {
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [attempt, setAttempt] = useState(0);
  if (!open && loaded) setLoaded(null);

  useEffect(() => {
    if (!open || !dueId) return;
    let live = true;
    fetchDue(dueId).then(
      (detail) => live && setLoaded({ id: dueId, detail }),
      (err: unknown) => live && setLoaded({ id: dueId, error: err instanceof Error ? err.message : "Could not load" })
    );
    return () => {
      live = false;
    };
  }, [open, dueId, attempt]);

  const current = loaded?.id === dueId ? loaded : null;
  const detail = current?.detail;

  return (
    <FinanceSheet open={open} onOpenChange={onOpenChange} title={detail?.due.name ?? "Bill"}>
      {current?.error ? (
        <div className="flex flex-col items-start gap-2">
          <p className="text-meta text-destructive">{current.error}</p>
          <Button
            variant="outline"
            className={SHEET_BUTTON_CLASS}
            onClick={() => {
              setLoaded(null);
              setAttempt((n) => n + 1);
            }}
          >
            Retry
          </Button>
        </div>
      ) : detail ? (
        <Body detail={detail} today={today} />
      ) : (
        <p className="text-meta text-muted-foreground">Loading…</p>
      )}
    </FinanceSheet>
  );
}
