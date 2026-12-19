import { useState } from "react";

import { Fold } from "@/components/system";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { ACTIVE, QUIET, progress, type Project } from "./work-fit/data";
import { DesktopChrome, FitMock, PhoneChrome, PhoneTitle, WORK_TABS, type FitMeta } from "./work-fit/frame";
import {
  CountsLine,
  DesktopBoard,
  PhoneBoard,
  ProjectCentre,
  ProjectPhoneBody,
  ProjectPhoneHeader,
  ProjectRow,
  ProjectSide,
  Ring,
  StateWord,
  stepCards,
} from "./work-fit/parts";

type View = "projects" | "board" | "plans";

const META: FitMeta = {
  id: "c",
  name: "Project cards",
  idea: "each project carries its own current step: a card per active project with what is in flight on it.",
  borrows: "Things 3's progress rings, Basecamp's project tiles, A's project view and board.",
};

function ProjectCard({ project, rows, onOpen }: { project: Project; rows: number; onOpen: (slug: string) => void }) {
  const { doing, needs, next } = stepCards(project.slug);
  const live = [...needs, ...doing];
  const shown = [...live, ...next].slice(0, rows);
  const rest = next.length - Math.max(0, shown.length - live.length);
  const { done, total } = progress(project);
  return (
    <Button
      variant="ghost"
      onClick={() => onOpen(project.slug)}
      className="flex h-auto min-h-0 w-full flex-col items-stretch gap-1 overflow-hidden rounded-lg border border-line bg-surface px-3 py-2.5 text-left font-normal whitespace-normal hover:bg-raised/60"
    >
      <span className="flex items-center gap-2">
        <Ring done={done} total={total} />
        <span className="min-w-0 flex-1 truncate text-body font-medium text-ink">{project.title}</span>
        <StateWord state={project.state} />
      </span>
      {project.current !== null && (
        <span className="truncate text-meta text-ink-2">
          <span className="font-mono text-muted">Step {project.current + 1}</span> · {project.steps[project.current].title}
        </span>
      )}
      {shown.length > 0 && (
        <span className="flex flex-col gap-0.5 pt-0.5">
          {shown.map((c) => (
            <span key={c.id} className="flex min-w-0 items-baseline gap-2">
              <span
                className={cn(
                  "w-16 flex-none text-caption",
                  c.stage === "needs_me" ? "text-warn" : c.stage === "doing" ? "text-primary" : "text-muted"
                )}
              >
                {c.stage === "needs_me" ? "needs you" : c.stage === "doing" ? "doing" : "next"}
              </span>
              <span className="min-w-0 flex-1 truncate text-meta text-ink">{c.title}</span>
            </span>
          ))}
        </span>
      )}
      {rest > 0 && <span className="text-caption text-muted">+{rest} next</span>}
    </Button>
  );
}

function PhoneCards({ onOpen }: { onOpen: (slug: string) => void }) {
  return (
    <div className="flex flex-col gap-2 px-4 pt-1">
      <CountsLine onNew={() => undefined} />
      {ACTIVE.map((p) => (
        <ProjectCard key={p.slug} project={p} rows={2} onOpen={onOpen} />
      ))}
      <QuietFold onOpen={onOpen} />
    </div>
  );
}

function QuietFold({ onOpen }: { onOpen: (slug: string) => void }) {
  return (
    <Fold title={`${QUIET.length} quiet or paused`} className="flex-none [&>div:last-child]:p-0">
      <div className="grid divide-line desk:grid-cols-3 desk:gap-x-0 phone:divide-y">
        {QUIET.map((p) => (
          <ProjectRow key={p.slug} project={p} onOpen={onOpen} />
        ))}
      </div>
    </Fold>
  );
}

function Phone() {
  const [view, setView] = useState<View>("projects");
  const [open, setOpen] = useState<string | null>(null);
  return (
    <PhoneChrome
      header={open ? <ProjectPhoneHeader slug={open} onBack={() => setOpen(null)} /> : <PhoneTitle title="Work" />}
      tabs={WORK_TABS}
      view={view}
      onView={(v) => {
        setView(v);
        setOpen(null);
      }}
    >
      {open ? <ProjectPhoneBody key={open} slug={open} /> : view === "projects" ? <PhoneCards onOpen={setOpen} /> : <PhoneBoard />}
    </PhoneChrome>
  );
}

function Desktop() {
  const [view, setView] = useState<View>("projects");
  const [open, setOpen] = useState<string | null>(null);
  let body;
  if (view === "board") body = <DesktopBoard />;
  else if (open)
    body = (
      <>
        <section aria-label="Project" className="min-w-0 flex-1 overflow-y-auto">
          <ProjectCentre key={open} slug={open} onBack={() => setOpen(null)} />
        </section>
        <aside className="w-[300px] flex-none overflow-y-auto border-l border-line">
          <ProjectSide slug={open} />
        </aside>
      </>
    );
  else
    body = (
      <div className="flex min-h-0 min-w-0 flex-1 flex-col gap-3 px-6 py-4">
        <CountsLine />
        <div className="grid min-h-0 flex-1 auto-rows-fr grid-cols-3 gap-3 [&>*]:min-h-0">
          {ACTIVE.map((p) => (
            <ProjectCard key={p.slug} project={p} rows={4} onOpen={setOpen} />
          ))}
        </div>
        <QuietFold onOpen={setOpen} />
      </div>
    );
  return (
    <DesktopChrome
      tabs={WORK_TABS}
      view={view}
      onView={(v) => {
        setView(v);
        setOpen(null);
      }}
      action="New project"
    >
      {body}
    </DesktopChrome>
  );
}

export default function Mock() {
  return <FitMock meta={META} phone={<Phone />} desktop={<Desktop />} />;
}
