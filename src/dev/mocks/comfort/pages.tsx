import { useRef, useState, type ReactNode } from "react";
import { CircleAlert, GitMerge, LoaderCircle } from "lucide-react";

import { Chip, Fold, ListRow, ListSection } from "@/components/system";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { HubId } from "@/nav/hubViews";
import { ACTIVITY, NEEDS_YOU, PROJECTS, RUNNING, SHIPPED, SUMMARY_LINE, viewRows } from "./data";

type FoldMode = "default" | "collapsed" | "expanded";

const SECTION_IDS = { needs: "needs", running: "running", projects: "projects" } as const;

function Rows({ children }: { children: ReactNode }) {
  // Fold pads its content; the rows run edge to edge like a ListSection.
  return <div className="-mx-3 -my-2 flex flex-col divide-y divide-line md:-mx-4">{children}</div>;
}

function StepBar({ done, total }: { done: number; total: number }) {
  return (
    <span className="flex gap-1 pt-1" aria-label={`Step ${done + 1} of ${total}`}>
      {Array.from({ length: total }, (_, i) => (
        <span
          key={i}
          className={cn("h-1 flex-1 rounded-full", i < done ? "bg-ink-2" : i === done ? "bg-primary" : "bg-raised")}
        />
      ))}
    </span>
  );
}

function Progress({ value }: { value: number }) {
  return (
    <span className="mt-1 block h-1 overflow-hidden rounded-full bg-raised">
      <span className="block h-full rounded-full bg-primary" style={{ width: `${Math.round(value * 100)}%` }} />
    </span>
  );
}

/** Home, summary first: a greeting and one sentence, chips that jump to a section, then folds. */
export function HomePage({ wide = false }: { wide?: boolean }) {
  const [mode, setMode] = useState<FoldMode>("default");
  const [generation, setGeneration] = useState(0);
  const sections = useRef<Record<string, HTMLElement | null>>({});

  // Fold is uncontrolled, so Collapse all remounts every fold with a new default.
  function setAll(next: FoldMode) {
    setMode(next);
    setGeneration((g) => g + 1);
  }
  const open = (urgent: boolean) => (mode === "default" ? urgent : mode === "expanded");
  const jump = (id: string) => sections.current[id]?.scrollIntoView({ behavior: "smooth", block: "start" });
  const anchor = (id: string) => (el: HTMLElement | null) => {
    sections.current[id] = el;
  };

  const needs = (
    <section ref={anchor(SECTION_IDS.needs)} className="scroll-mt-3">
      <Fold key={`needs-${generation}`} title="Needs you" summary={NEEDS_YOU.length} defaultOpen={open(true)}>
        <Rows>
          {NEEDS_YOU.map((n) => (
            <ListRow
              key={n.id}
              leading={<CircleAlert className="text-warn" aria-hidden="true" />}
              title={n.title}
              description={n.description}
              meta={n.meta}
              action={
                <Button variant="outline" size="sm" className="h-11 sm:h-7">
                  {n.action}
                </Button>
              }
            />
          ))}
        </Rows>
      </Fold>
    </section>
  );

  const running = (
    <section ref={anchor(SECTION_IDS.running)} className="scroll-mt-3">
      <Fold key={`running-${generation}`} title="Running" summary={RUNNING.length} defaultOpen={open(true)}>
        <Rows>
          {RUNNING.map((r) => (
            <ListRow
              key={r.id}
              leading={<LoaderCircle className="text-primary motion-safe:animate-spin" aria-hidden="true" />}
              title={r.title}
              description={r.description}
              detail={<Progress value={r.progress} />}
              meta={r.meta}
              onClick={() => {}}
            />
          ))}
        </Rows>
      </Fold>
    </section>
  );

  const projects = (
    <section ref={anchor(SECTION_IDS.projects)} className="scroll-mt-3">
      <Fold key={`projects-${generation}`} title="Projects" summary={PROJECTS.length} defaultOpen={open(false)}>
        <Rows>
          {PROJECTS.map((p) => (
            <ListRow
              key={p.id}
              flush
              title={p.title}
              description={p.step}
              detail={<StepBar done={p.done} total={p.total} />}
              meta={`${p.done} of ${p.total}`}
              onClick={() => {}}
            />
          ))}
        </Rows>
      </Fold>
    </section>
  );

  const activity = (
    <Fold key={`activity-${generation}`} title="Activity" summary={ACTIVITY.length} defaultOpen={open(false)}>
      <Rows>
        {ACTIVITY.map((a) => (
          <ListRow key={a.id} flush title={<span className="font-normal">{a.title}</span>} meta={a.meta} />
        ))}
      </Rows>
    </Fold>
  );

  const shipped = (
    <Fold key={`shipped-${generation}`} title="Shipped today" summary={SHIPPED.length} defaultOpen={open(false)}>
      <Rows>
        {SHIPPED.map((s) => (
          <ListRow
            key={s.id}
            leading={<GitMerge className="text-ok" aria-hidden="true" />}
            title={s.title}
            meta={s.meta}
          />
        ))}
      </Rows>
    </Fold>
  );

  return (
    <>
      <div className="flex flex-col gap-2">
        <h1 className="text-heading font-semibold text-ink">Good morning</h1>
        <p className="text-body text-ink-2">{SUMMARY_LINE}</p>
        <div className="flex flex-wrap items-center gap-2 pt-1">
          <Chip tone="warn" onClick={() => jump(SECTION_IDS.needs)}>
            2 need you
          </Chip>
          <Chip onClick={() => jump(SECTION_IDS.running)}>3 running</Chip>
          <Chip onClick={() => jump(SECTION_IDS.projects)}>4 projects</Chip>
          <Button
            variant="ghost"
            size="sm"
            className="-mr-2 ml-auto h-11 px-2 font-normal sm:h-7"
            onClick={() => setAll(mode === "collapsed" ? "expanded" : "collapsed")}
          >
            {mode === "collapsed" ? "Expand all" : "Collapse all"}
          </Button>
        </div>
      </div>
      {wide ? (
        <div className="grid grid-cols-2 items-start gap-4">
          <div className="flex flex-col gap-3">
            {needs}
            {running}
          </div>
          <div className="flex flex-col gap-3">
            {projects}
            {activity}
            {shipped}
          </div>
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          {needs}
          {running}
          {projects}
          {activity}
          {shipped}
        </div>
      )}
    </>
  );
}

/** Any view other than Home: a list of made-up rows, long enough to scroll. */
export function ViewPage({ hub, view, label }: { hub: HubId; view: string; label: string }) {
  return (
    <ListSection title={label}>
      {viewRows(hub, view).map(([title, meta], i) => (
        <ListRow key={i} flush title={title} meta={meta} onClick={() => {}} />
      ))}
    </ListSection>
  );
}
