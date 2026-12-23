import { useEffect, useState } from "react";
import { Line, LineChart, XAxis, YAxis } from "recharts";

import { fetchAccount, type AccountDetail, type AccountView, type DueView, type Snapshot } from "@/api/finance";
import { SectionHead } from "@/components/system";
import { Button } from "@/components/ui/button";
import { ChartContainer, type ChartConfig } from "@/components/ui/chart";
import { cn } from "@/lib/utils";
import { FinanceSheet } from "./FinanceSheet";
import { Amount, useMask } from "./Masked";
import { accountLabel, ageLong, daysBetween, shortDate, SOURCE_LABEL } from "./model";
import { useOpenSheet } from "./openSheet";
import { inDays, inDaysShort, lastDot, type SeriesPoint } from "./parts";

const CONFIG = { value: { label: "Balance", color: "var(--color-ink-2)" } } satisfies ChartConfig;
const SHEET_BUTTON_CLASS = "h-11 text-meta md:h-8";
const FIGURE = /\d{1,3}(?:,\d{3})*\.\d{2}/g;

function localToday(): string {
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

function useMaskFigures() {
  const { masked } = useMask();
  return (text: string) => (masked ? text.replace(FIGURE, "•••") : text);
}

function History({ points }: { points: SeriesPoint[] }) {
  return (
    <section className="flex flex-col gap-1.5">
      <SectionHead title="History" count={points.length} />
      <ChartContainer
        config={CONFIG}
        initialDimension={{ width: 340, height: 72 }}
        className="aspect-auto h-18 w-full"
        role="img"
        aria-label={`Balance from ${points[0].date} to ${points[points.length - 1].date}`}
      >
        <LineChart data={points} margin={{ top: 4, right: 6, bottom: 0, left: 6 }}>
          <XAxis
            dataKey="date"
            ticks={[points[0].date, points[points.length - 1].date]}
            interval={0}
            tickLine={false}
            axisLine={{ stroke: "var(--color-line)" }}
            className="font-mono"
          />
          <YAxis hide domain={["dataMin", "dataMax"]} />
          <Line
            dataKey="value"
            type="linear"
            isAnimationActive={false}
            stroke="var(--color-value)"
            strokeWidth={1.6}
            dot={lastDot(points.length - 1, 3)}
            activeDot={false}
          />
        </LineChart>
      </ChartContainer>
    </section>
  );
}

function Trail({ trail, currentId }: { trail: Snapshot[]; currentId: string | null }) {
  const maskFigures = useMaskFigures();
  const rows = [...trail].sort((a, b) => a.as_of.localeCompare(b.as_of) || a.created_at.localeCompare(b.created_at));
  return (
    <section className="flex flex-col gap-1.5">
      <SectionHead title="Sources" count={rows.length} />
      <ol className="flex flex-col divide-y divide-line rounded-lg border border-line bg-surface">
        {rows.map((s) => {
          const current = s.id === currentId;
          const rejected = s.rejected_at !== null;
          return (
            <li key={s.id} className="grid grid-cols-[10px_minmax(0,1fr)_auto] items-baseline gap-x-2.5 px-3 py-2">
              <span
                className={cn("size-2 rounded-full", current ? "bg-ink" : "border border-muted-foreground")}
                role={current ? "img" : undefined}
                aria-label={current ? "Current figure" : undefined}
              />
              <span className="flex min-w-0 flex-col">
                <span className="text-body text-ink">
                  {SOURCE_LABEL[s.source_kind]}
                  <span className="text-muted-foreground"> · {shortDate(s.as_of)}</span>
                </span>
                {rejected && <span className="text-caption text-muted-foreground">Corrected</span>}
                {s.note && <span className="truncate text-caption text-muted-foreground">{maskFigures(s.note)}</span>}
              </span>
              <Amount value={s.value} className={cn("text-body text-ink", rejected && "text-muted-foreground line-through")} />
            </li>
          );
        })}
      </ol>
    </section>
  );
}

function Statement({ due, today }: { due: DueView; today: string }) {
  return (
    <section className="flex flex-col gap-1.5">
      <SectionHead title="Statement" />
      <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-1 text-meta">
        <dt className="text-muted-foreground">Balance</dt>
        <dd className="text-ink">
          <Amount value={due.statement_balance} className="text-meta" />
          <span className="text-muted-foreground"> · min </span>
          <Amount value={due.minimum_due} className="text-meta" />
        </dd>
        <dt className="text-muted-foreground">Due</dt>
        <dd className="text-ink">
          {shortDate(due.due_date)}, {inDays(daysBetween(today, due.due_date))}
        </dd>
        <dt className="text-muted-foreground">Payment</dt>
        <dd className="text-ink">
          {due.scheduled_amount !== null ? (
            <>
              <Amount value={due.scheduled_amount} className="text-meta" />
              {due.scheduled_on && ` on ${shortDate(due.scheduled_on)}`}
            </>
          ) : due.autopay ? (
            "Autopay"
          ) : (
            "None seen"
          )}
        </dd>
      </dl>
    </section>
  );
}

function Pays({ detail, today }: { detail: AccountDetail; today: string }) {
  if (detail.charges.length === 0) return null;
  return (
    <section className="flex flex-col gap-1.5">
      <SectionHead title="Pays" count={detail.charges.length} />
      <ul className="flex flex-col gap-1">
        {detail.charges.map((c) => (
          <li key={c.id} className="flex items-baseline gap-2 text-meta">
            <span className="min-w-0 flex-1 truncate text-ink">{c.name}</span>
            {c.next_date && (
              <span className="font-mono text-caption text-muted-foreground">{inDaysShort(daysBetween(today, c.next_date))}</span>
            )}
            <Amount value={c.amount} approx={c.approx} none="amount not known" className="text-meta text-ink" />
          </li>
        ))}
      </ul>
    </section>
  );
}

function Body({ detail }: { detail: AccountDetail }) {
  const today = localToday();
  const { account } = detail;
  const figure = account.figure;
  const statement = detail.dues.find((d) => d.kind === "statement");
  return (
    <>
      <div className="flex flex-col gap-0.5">
        <Amount value={figure?.value ?? null} none="No figure yet" className="self-start text-heading font-medium text-ink" />
        {figure && (
          <p className="text-meta text-ink-2">
            {ageLong(figure)}
            {account.owed && " · owed"}
          </p>
        )}
        {account.stale && <p className="text-meta text-warn">Older than usual</p>}
      </div>
      {detail.history.length > 1 && <History points={detail.history} />}
      {detail.trail.length > 0 && <Trail trail={detail.trail} currentId={figure?.snapshot_id ?? null} />}
      {statement && <Statement due={statement} today={today} />}
      <Pays detail={detail} today={today} />
    </>
  );
}

function Footer({ account }: { account: AccountView }) {
  const openSheet = useOpenSheet();
  const { figure } = account;
  return (
    <>
      <Button variant="outline" className={SHEET_BUTTON_CLASS} onClick={() => openSheet({ kind: "manual", id: account.id })}>
        Type a figure
      </Button>
      {figure && (
        <Button
          variant="outline"
          className={SHEET_BUTTON_CLASS}
          onClick={() => openSheet({ kind: "correct", accountId: account.id, snapshotId: figure.snapshot_id })}
        >
          Correct this figure
        </Button>
      )}
    </>
  );
}

interface Loaded {
  id: string;
  detail?: AccountDetail;
  error?: string;
}

interface AccountSheetProps {
  accountId: string | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  reloadKey: number;
}

export function AccountSheet({ accountId, open, onOpenChange, reloadKey }: AccountSheetProps) {
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [attempt, setAttempt] = useState(0);
  if (!open && loaded) setLoaded(null);

  useEffect(() => {
    if (!open || !accountId) return;
    let live = true;
    fetchAccount(accountId).then(
      (detail) => live && setLoaded({ id: accountId, detail }),
      (err: unknown) => live && setLoaded({ id: accountId, error: err instanceof Error ? err.message : "Could not load" })
    );
    return () => {
      live = false;
    };
  }, [open, accountId, reloadKey, attempt]);

  const current = loaded?.id === accountId ? loaded : null;
  const detail = current?.detail;

  return (
    <FinanceSheet
      open={open}
      onOpenChange={onOpenChange}
      title={detail?.account.name ?? "Account"}
      subtitle={detail && accountLabel(detail.account)}
      footer={detail && <Footer account={detail.account} />}
    >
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
        <Body detail={detail} />
      ) : (
        <p className="text-meta text-muted-foreground">Loading…</p>
      )}
    </FinanceSheet>
  );
}
