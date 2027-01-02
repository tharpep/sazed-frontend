import { useState } from "react";
import { ChevronRight } from "lucide-react";

import type { LiveDone } from "@/api/live";
import { ListRow, ListSection } from "@/components/system";
import { cn } from "@/lib/utils";

import { ago } from "./format";
import { useLiveNav } from "./liveNav";
import { Section } from "./Section";

const OUTCOME = {
  done: { dot: "bg-ok", word: "Done", title: "text-ink" },
  failed: { dot: "bg-err", word: "Failed", title: "text-err" },
  timed_out: { dot: "bg-warn", word: "Timed out", title: "text-ink" },
  closed: { dot: "bg-muted-foreground", word: "Closed", title: "text-ink" },
} as const;

const keyOf = (row: LiveDone) => `${row.kind}:${row.id}:${row.finished_at}`;

export function Recent({ rows, nowMs, bare }: { rows: LiveDone[]; nowMs: number; bare?: boolean }) {
  const [first] = useState(() => new Set(rows.map(keyOf)));
  const nav = useLiveNav();
  if (rows.length === 0) return null;
  const opener = (row: LiveDone) => {
    const card = row.result && (row.kind !== "job" || row.outcome === "done") ? row.card : null;
    if (card) return () => nav.openCard(card);
    if (row.kind === "job") return () => nav.openItem({ kind: "job", id: row.id });
    return undefined;
  };
  const list = rows.map((row) => {
    const key = keyOf(row);
    const outcome = OUTCOME[row.kind === "session" ? "closed" : row.outcome];
    const open = opener(row);
    const said = `${outcome.word} ${ago(row.finished_at, nowMs)}`;
    const drawn = (
      <ListRow
        key={key}
        leading={<span aria-hidden="true" className={cn("size-2 rounded-full", outcome.dot)} />}
        title={<span className={outcome.title}>{row.title}</span>}
        meta={
          open ? (
            <span className="flex items-center gap-1">
              {said}
              <ChevronRight aria-hidden="true" className="size-3.5" />
            </span>
          ) : (
            said
          )
        }
        onClick={open}
      />
    );
    if (first.has(key)) return drawn;
    return (
      <div key={key} className="grid grid-rows-[1fr] transition-[grid-template-rows,opacity] duration-300 motion-reduce:transition-none starting:grid-rows-[0fr] starting:opacity-0">
        <div className="min-h-0 overflow-hidden">{drawn}</div>
      </div>
    );
  });
  if (bare) return list;
  return (
    <Section title="Recent">
      <ListSection>{list}</ListSection>
    </Section>
  );
}
