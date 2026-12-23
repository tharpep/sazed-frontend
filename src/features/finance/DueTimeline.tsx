import { useState } from "react";

import type { DueView } from "@/api/finance";
import { Chip, ListMore, ListRow, ListSection, SectionHead } from "@/components/system";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { Amount } from "./Masked";
import { cadenceLabel, dueInDays, shortDate } from "./model";
import { useOpenSheet } from "./openSheet";
import { inDays, inDaysShort } from "./parts";

const TICKS = [0, 7, 14, 21, 28];

function dateIn(today: string, offset: number): string {
  const [y, m, d] = today.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + offset)).toISOString().slice(0, 10);
}

function Timeline({ dues, days, today }: { dues: DueView[]; days: number; today: string }) {
  const at = (n: number) => `${(n / days) * 100}%`;
  const ticks = TICKS.filter((t) => t <= days);
  return (
    <div className="relative h-16" role="img" aria-label={`Due in the next ${days} days`}>
      <span className="absolute inset-x-0 top-10 h-px bg-line" />
      <span className="absolute top-0.5 bottom-5.5 left-0 w-px bg-primary" />
      {dues.map((d) => (
        <span
          key={d.id}
          style={{ left: at(dueInDays(d, today)) }}
          className={cn(
            "absolute w-2 -translate-x-1/2 rounded-sm",
            d.kind === "charge" ? "top-7 h-3 bg-ink-2/40" : "top-2.5 h-7.5 bg-ink-2"
          )}
        />
      ))}
      {ticks.map((t, i) => (
        <span
          key={t}
          style={{ left: at(t) }}
          className={cn(
            "absolute top-11.5 font-mono text-caption whitespace-nowrap text-muted-foreground",
            i === 0 ? "" : t === days ? "-translate-x-full" : "-translate-x-1/2"
          )}
        >
          {t === 0 ? "today" : shortDate(dateIn(today, t))}
        </span>
      ))}
    </div>
  );
}

function DueRow({ due, today }: { due: DueView; today: string }) {
  const openSheet = useOpenSheet();
  const left = dueInDays(due, today);
  return (
    <ListRow
      onClick={() => openSheet({ kind: "bill", id: due.id })}
      title={<span className={due.kind === "charge" ? "font-normal" : undefined}>{due.name}</span>}
      description={cadenceLabel(due)}
      detail={due.autopay && <Badge variant="tag" className="mt-1">Autopay</Badge>}
      value={<Amount plain value={due.amount} approx={due.approx} none="amount not known" className="text-ink" />}
      meta={
        <span className={left <= 7 ? "text-ink-2" : undefined}>
          <span className="md:hidden">{inDaysShort(left)}</span>
          <span className="hidden md:inline">{inDays(left)}</span>
        </span>
      }
    />
  );
}

interface DueSectionProps {
  days: number;
  dues: DueView[];
  initial: number;
  today: string;
  className?: string;
}

export function DueSection({ days, dues, initial, today, className }: DueSectionProps) {
  const [expanded, setExpanded] = useState(false);
  const inRange = dues.filter((d) => dueInDays(d, today) <= days);
  const shown = expanded ? inRange : inRange.slice(0, initial);
  const hidden = inRange.length - shown.length;
  return (
    <section className={cn("flex-col gap-3", className)}>
      <SectionHead title={`Due in ${days} days`} count={inRange.length} />
      <Timeline dues={inRange} days={days} today={today} />
      <ListSection>
        {shown.map((d) => (
          <DueRow key={d.id} due={d} today={today} />
        ))}
        {hidden > 0 && <ListMore count={hidden} onClick={() => setExpanded(true)} />}
      </ListSection>
    </section>
  );
}

export function NextDueChip({ due, today }: { due: DueView; today: string }) {
  const openSheet = useOpenSheet();
  return (
    <Chip onClick={() => openSheet({ kind: "bill", id: due.id })}>
      {due.name} {inDays(dueInDays(due, today))}
    </Chip>
  );
}
