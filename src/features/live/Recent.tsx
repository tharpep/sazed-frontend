import type { LiveDone, LiveOutcome } from "@/api/live";
import { ListRow, ListSection } from "@/components/system";
import { cn } from "@/lib/utils";

import { ago } from "./format";
import { Section } from "./Section";

const OUTCOME: Record<LiveOutcome, { dot: string; label: string; title: string }> = {
  done: { dot: "bg-ok", label: "Done", title: "text-ink" },
  failed: { dot: "bg-err", label: "Failed", title: "text-err" },
  timed_out: { dot: "bg-warn", label: "Timed out", title: "text-ink" },
};

export function Recent({ rows, nowMs }: { rows: LiveDone[]; nowMs: number }) {
  if (rows.length === 0) return null;
  return (
    <Section title="Recent">
      <ListSection>
        {rows.map((row) => {
          const outcome = OUTCOME[row.outcome];
          return (
            <ListRow
              key={`${row.kind}:${row.id}:${row.finished_at}`}
              leading={<span role="img" aria-label={outcome.label} className={cn("size-2 rounded-full", outcome.dot)} />}
              title={<span className={outcome.title}>{row.title}</span>}
              meta={ago(row.finished_at, nowMs)}
            />
          );
        })}
      </ListSection>
    </Section>
  );
}
