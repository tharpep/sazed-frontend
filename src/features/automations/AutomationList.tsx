import { useState } from "react";

import type { Automation, RunStatus } from "@/api/automations";
import { Fold, ListMore, ListRow, ListSection, SectionHead } from "@/components/system";
import { cn } from "@/lib/utils";
import { StatusIcon } from "./StatusIcon";
import { RUN_LABEL, ago, describeCron, nextParts, runTone } from "./format";

const UP_NEXT_SHOWN = 8;
const WAITING: Partial<Record<RunStatus, number>> = { needs_approval: 0, error: 1, missed: 2 };
const ROWS = "[&_[aria-current=true]]:bg-raised [&_button]:min-h-11";

function needsYou(a: Automation): boolean {
  if (a.last_status === "needs_approval" || a.last_status === "error") return true;
  return a.enabled && a.last_status === "missed";
}

const time = (iso: string | null, missing: number) => (iso ? Date.parse(iso) : missing);

function group(items: Automation[]) {
  const rank = (a: Automation) => WAITING[a.last_status!] ?? 3;
  return {
    waiting: items
      .filter(needsYou)
      .sort((a, b) => rank(a) - rank(b) || time(b.last_run_at, 0) - time(a.last_run_at, 0)),
    upNext: items
      .filter((a) => a.enabled && !needsYou(a))
      .sort((a, b) => time(a.next_run_at, Infinity) - time(b.next_run_at, Infinity)),
    paused: items.filter((a) => !a.enabled && !needsYou(a)),
  };
}

interface RowProps {
  item: Automation;
  openId: string | null;
  onOpen: (id: string) => void;
  labelNext: boolean;
}

function Row({ item: a, openId, onOpen, labelNext }: RowProps) {
  const next = a.enabled && a.next_run_at ? nextParts(a.next_run_at, a.trigger.timezone) : null;
  const schedule = describeCron(a.trigger.cron);
  return (
    <ListRow
      wrap
      onClick={() => onOpen(a.id)}
      current={a.id === openId}
      leading={<StatusIcon status={a.last_status} />}
      title={<span className="line-clamp-2 [overflow-wrap:anywhere]">{a.name}</span>}
      description={<span className={cn("[overflow-wrap:anywhere]", schedule === a.trigger.cron && "font-mono")}>{schedule}</span>}
      detail={
        a.last_status ? (
          <span className={runTone(a.last_status)}>
            {RUN_LABEL[a.last_status]}
            {a.last_run_at && <span className="font-normal text-muted-foreground"> · {ago(a.last_run_at)}</span>}
          </span>
        ) : (
          <span className="text-muted-foreground">Hasn't run yet</span>
        )
      }
      meta={
        next ? (
          <>
            <span className={labelNext ? undefined : "sr-only"}>Next run</span>
            <span className="text-meta text-ink-2">{next.day}</span>
            <span>{next.time}</span>
          </>
        ) : (
          <span>{a.enabled ? "Not scheduled" : "Paused"}</span>
        )
      }
    />
  );
}

interface Props {
  items: Automation[];
  openId: string | null;
  onOpen: (id: string) => void;
}

export function AutomationList({ items, openId, onOpen }: Props) {
  const [showAll, setShowAll] = useState(false);
  const [pausedOpen, setPausedOpen] = useState(false);
  const { waiting, upNext, paused } = group(items);
  const expanded = showAll || upNext.slice(UP_NEXT_SHOWN).some((a) => a.id === openId);
  const shown = expanded ? upNext : upNext.slice(0, UP_NEXT_SHOWN);
  const row = (a: Automation, labelNext = false) => (
    <Row key={a.id} item={a} openId={openId} onOpen={onOpen} labelNext={labelNext} />
  );

  return (
    <>
      {waiting.length > 0 && (
        <div className={cn("flex flex-col gap-1.5", ROWS)}>
          <SectionHead title="Needs you" count={waiting.length} />
          <ListSection>{waiting.map((a) => row(a, true))}</ListSection>
        </div>
      )}
      {upNext.length > 0 && (
        <div className={cn("flex flex-col gap-1.5", ROWS)}>
          <SectionHead title="Up next" count={upNext.length} />
          <ListSection>
            {shown.map((a) => row(a))}
            {shown.length < upNext.length && (
              <ListMore count={upNext.length - shown.length} onClick={() => setShowAll(true)} />
            )}
          </ListSection>
        </div>
      )}
      {paused.length > 0 && (
        <Fold
          title="Paused"
          summary={paused.length}
          open={pausedOpen || paused.some((a) => a.id === openId) || paused.length === items.length}
          onOpenChange={setPausedOpen}
          className={cn("shrink-0", ROWS)}
        >
          <div className="-mx-3 -my-2 flex flex-col divide-y divide-line md:-mx-4">{paused.map((a) => row(a))}</div>
        </Fold>
      )}
    </>
  );
}
