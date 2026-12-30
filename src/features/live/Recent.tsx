import type { LiveDone } from "@/api/live";
import { ListRow, ListSection } from "@/components/system";
import { cn } from "@/lib/utils";

import { ago } from "./format";
import { Section } from "./Section";

const OUTCOME = {
  done: { dot: "bg-ok", word: "Done", title: "text-ink" },
  failed: { dot: "bg-err", word: "Failed", title: "text-err" },
  timed_out: { dot: "bg-warn", word: "Timed out", title: "text-ink" },
  closed: { dot: "bg-muted-foreground", word: "Closed", title: "text-ink" },
} as const;

export function Recent({ rows, nowMs, bare }: { rows: LiveDone[]; nowMs: number; bare?: boolean }) {
  if (rows.length === 0) return null;
  const list = rows.map((row) => {
    const outcome = OUTCOME[row.kind === "session" ? "closed" : row.outcome];
    return (
      <ListRow
        key={`${row.kind}:${row.id}:${row.finished_at}`}
        leading={<span aria-hidden="true" className={cn("size-2 rounded-full", outcome.dot)} />}
        title={<span className={outcome.title}>{row.title}</span>}
        meta={`${outcome.word} ${ago(row.finished_at, nowMs)}`}
      />
    );
  });
  if (bare) return list;
  return (
    <Section title="Recent">
      <ListSection>{list}</ListSection>
    </Section>
  );
}
