import type { ReactNode } from "react";

import type { Project } from "@/api/projects";
import { Fold } from "@/components/system";
import { stepNumbers } from "@/widgets/projectWork";
import { MiniTrack } from "@/widgets/stepTrack";

import type { FoldState } from "./folds";
import { MoreLink, StillLine } from "./Group";
import { goTo, openProject } from "./homeNav";
import type { Today } from "./summary";

const flush = "-mx-3 -my-2 md:-mx-4";

function Summary({ count, note }: { count: ReactNode; note?: ReactNode }) {
  return (
    <>
      <span className="tabular-nums">{count}</span>
      {note && <span className="font-sans"> · {note}</span>}
    </>
  );
}

export function TodayLine({ today }: { today: Today }) {
  const entries = today.entries ?? [];
  if (entries.length === 0 && !today.note) return null;
  return (
    <p aria-label="Today" className="text-meta text-ink-2">
      {entries.map((e, i) => (
        <span key={i}>
          {i > 0 && <span className="text-muted-foreground"> · </span>}
          {e.timed && <span className="mr-1 font-mono text-muted-foreground tabular-nums">{e.when}</span>}
          {e.text}
        </span>
      ))}
      {today.note && (
        <span className="text-muted-foreground">
          {entries.length > 0 && " · "}
          {today.note}
        </span>
      )}
    </p>
  );
}

export function ProjectsBox({ projects, fold }: { projects: Project[]; fold: FoldState }) {
  if (projects.length === 0) {
    return (
      <section aria-label="Projects by rank" className="min-w-0">
        <StillLine title="Projects" text="No active projects." />
      </section>
    );
  }
  return (
    <section aria-label="Projects by rank" className="min-w-0">
      <Fold
        title="Projects"
        summary={<Summary count={projects.length} note="by rank" />}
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
                  <span className="text-body wrap-anywhere text-ink">{p.title}</span>
                  <span className="font-mono text-caption text-muted-foreground tabular-nums">
                    {p.steps_done}/{p.steps_total}
                  </span>
                  <span className="col-span-2 min-w-0">
                    <MiniTrack steps={p.workstreams} currentId={p.current?.id ?? null} />
                  </span>
                  <span className="col-span-2 flex min-w-0 text-caption text-muted-foreground">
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
