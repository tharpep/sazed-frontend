import { useState, type ReactNode } from "react";
import { ChevronRight } from "lucide-react";

import type { Project, ProjectCard } from "@/api/projects";
import { openCardSheet } from "@/features/backlog/CardSheet";
import { Fold } from "@/components/system";
import { cn } from "@/lib/utils";
import { cardPrRef, stepNumbers } from "@/widgets/projectWork";
import { MiniTrack } from "@/widgets/stepTrack";

import type { FoldState } from "./folds";
import { MoreLink, StillLine } from "./Group";
import { goTo, openProject } from "./homeNav";
import { clockOf, firstRows, shippedDays } from "./shipped";
import type { Today } from "./summary";

const box = "min-w-0 overflow-hidden rounded-[10px] border border-line bg-surface";
const boxHead = "flex flex-wrap items-baseline gap-x-2 gap-y-0.5 border-b border-line px-3.5 py-2.5 text-meta font-medium text-ink";
// These rows run edge to edge with their own padding, so they undo the Fold panel's.
const flush = "-mx-3 -my-2 md:-mx-4";

function Summary({ count, note }: { count: ReactNode; note?: ReactNode }) {
  return (
    <>
      <span className="tabular-nums">{count}</span>
      {note && <span className="font-sans"> · {note}</span>}
    </>
  );
}

function dateLabel(d: Date) {
  return d.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" });
}

/** The phone's and narrow page's one Today line, under the counts. */
export function TodayLine({ today, className }: { today: Today; className?: string }) {
  const entries = today.entries ?? [];
  if (entries.length === 0 && !today.note) return null;
  return (
    <p aria-label="Today" className={cn("text-meta text-ink-2", className)}>
      {entries.map((e, i) => (
        <span key={i}>
          {i > 0 && <span className="text-muted"> · </span>}
          {e.timed && <span className="mr-1 font-mono text-muted tabular-nums">{e.when}</span>}
          {e.text}
        </span>
      ))}
      {today.note && (
        <span className="text-muted">
          {entries.length > 0 && " · "}
          {today.note}
        </span>
      )}
    </p>
  );
}

export function TodayBox({ today, className }: { today: Today; className?: string }) {
  return (
    <section aria-label="Today" className={cn(box, className)}>
      <h2 className={boxHead}>
        Today <span className="font-normal text-muted">{dateLabel(new Date())}</span>
      </h2>
      <div className="px-3.5 py-2.5">
        {today.entries?.map((e, i) => (
          <div key={i} className="grid grid-cols-[52px_minmax(0,1fr)] gap-2.5 py-0.5 text-meta">
            <span className="font-mono text-muted tabular-nums">{e.when}</span>
            <span className="text-ink">{e.text}</span>
          </div>
        ))}
        {(today.note || !today.entries) && (
          <p className="py-0.5 text-meta text-muted">{today.note ?? "Loading…"}</p>
        )}
      </div>
    </section>
  );
}

export function ProjectsBox({ projects, waiting, fold }: { projects: Project[] | null; waiting: number; fold: FoldState }) {
  if (!projects?.length) {
    return (
      <section aria-label="Projects by rank" className="min-w-0">
        <StillLine title="Projects" text={projects ? `No active projects${waiting > 0 ? ` · ${waiting} waiting on you` : ""}.` : "…"} />
      </section>
    );
  }
  return (
    <section aria-label="Projects by rank" className="min-w-0">
      <Fold
        title="Projects"
        summary={<Summary count={projects.length} note={waiting > 0 ? `by rank · ${waiting} waiting` : "by rank"} />}
        open={fold.open}
        onOpenChange={fold.onOpenChange}
      >
        <div className={flush}>
          <ul className="divide-y divide-line">
            {projects.map((p) => (
              <li key={p.id}>
                <button
                  type="button"
                  onClick={() => openProject(p.slug)}
                  className="grid min-h-11 w-full grid-cols-[minmax(0,1fr)_auto] gap-x-2.5 gap-y-0.5 px-3.5 py-2 text-left hover:bg-raised"
                >
                  <span className="truncate text-body text-ink">{p.title}</span>
                  <span className="font-mono text-caption text-muted tabular-nums">
                    {p.steps_done}/{p.steps_total}
                  </span>
                  <span className="col-span-2 min-w-0">
                    <MiniTrack steps={p.workstreams} currentId={p.current?.id ?? null} />
                  </span>
                  <span className="col-span-2 flex min-w-0 text-caption text-muted">
                    <span className="truncate">{stepLabel(p)}</span>
                    <span className="shrink-0 whitespace-nowrap">
                      &nbsp;· {p.progress.done} of {p.progress.total} cards done
                    </span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
          <div className="flex justify-end border-t border-line px-3.5 py-1.5">
            <MoreLink onClick={() => goTo({ hub: "work", view: "projects" })}>All projects</MoreLink>
          </div>
        </div>
      </Fold>
    </section>
  );
}

function stepLabel(p: Project): string {
  const n = p.current ? stepNumbers(p.workstreams).get(p.current.id) : undefined;
  return p.current && n ? `Step ${n}: ${p.current.title}` : "No open step";
}

const SHIPPED_SHOWN = 8;

/** Done cards from the board's 14 days by local day; a row opens the card over Home. */
export function ShippedBox({
  cards,
  projectOf,
  fold,
}: {
  cards: ProjectCard[] | null;
  projectOf: Map<string, string>;
  fold: FoldState;
}) {
  const [all, setAll] = useState(false);
  const days = cards ? shippedDays(cards) : [];
  const total = days.reduce((n, d) => n + d.cards.length, 0);
  const shown = all ? days : firstRows(days, SHIPPED_SHOWN);
  if (!total) {
    return (
      <section aria-label="Shipped" className="min-w-0">
        <StillLine title="Shipped" text={cards ? "Nothing in the last 14 days." : "…"} />
      </section>
    );
  }
  return (
    <section aria-label="Shipped" className="min-w-0">
      <Fold
        title="Shipped"
        summary={<Summary count={total} note="last 14 days" />}
        open={fold.open}
        onOpenChange={fold.onOpenChange}
      >
        <div className={flush}>
          {shown.map((d) => (
            <div key={d.key}>
              <h3 className="flex items-baseline gap-1.5 px-3.5 pt-2.5 pb-0.5 text-caption font-medium text-ink-2">
                {d.label}
                <span className="font-mono font-normal text-muted tabular-nums">{d.cards.length || "none"}</span>
              </h3>
              <ul className="divide-y divide-line">
                {d.cards.map((c) => {
                  const project = c.workstream_id ? projectOf.get(c.workstream_id) : undefined;
                  return (
                    <li key={c.id}>
                      <button
                        type="button"
                        onClick={() => openCardSheet(c)}
                        className="grid min-h-11 w-full grid-cols-[minmax(0,1fr)_auto] gap-x-2.5 gap-y-0.5 px-3.5 py-2 text-left hover:bg-raised"
                      >
                        <span className="line-clamp-2 text-meta text-ink">{c.title}</span>
                        <span className="font-mono text-caption text-muted tabular-nums">{clockOf(c.done_at!)}</span>
                        <span className="col-span-2 truncate text-caption text-muted">
                          {[project, cardPrRef(c) ?? "Marked done"].filter(Boolean).join(" · ")}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
          {total > SHIPPED_SHOWN && (
            <button
              type="button"
              onClick={() => setAll(!all)}
              className="flex min-h-11 w-full items-center border-t border-line px-3.5 text-meta text-muted hover:bg-raised hover:text-ink desk:min-h-9"
            >
              {all ? "Show fewer" : `Show all ${total}`}
            </button>
          )}
        </div>
      </Fold>
    </section>
  );
}

interface LinkRow {
  key: string;
  label: string;
  text: string;
  alert?: boolean;
  onClick: () => void;
}

/** One-line links out of Home: each names its destination and carries a live summary. */
export function LinkRows({ rows, label, fold }: { rows: LinkRow[]; label: string; fold: FoldState }): ReactNode {
  if (rows.length === 0) return null;
  const alerts = rows.filter((r) => r.alert).length;
  // A closed fold must still say when something out there is wrong.
  const summary = alerts ? (
    <span className="font-sans text-err">
      {alerts} {alerts === 1 ? "needs" : "need"} a look
    </span>
  ) : (
    <Summary count={rows.length} />
  );
  return (
    <nav aria-label={label} className="min-w-0">
      <Fold title={label} summary={summary} open={fold.open} onOpenChange={fold.onOpenChange}>
        <ul className={cn(flush, "divide-y divide-line")}>
          {rows.map((r) => (
            <li key={r.key}>
              <button
                type="button"
                onClick={r.onClick}
                className="flex min-h-11 w-full items-center gap-2.5 px-3.5 py-2 text-left hover:bg-raised"
              >
                <span aria-hidden="true" className={cn("size-1.5 shrink-0 rounded-full", r.alert ? "bg-err" : "bg-muted")} />
                <span className="line-clamp-2 min-w-0 flex-1 text-meta text-ink">
                  <span className="text-muted">{r.label}</span> {r.text}
                </span>
                <ChevronRight className="size-3.5 shrink-0 text-muted" aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      </Fold>
    </nav>
  );
}
