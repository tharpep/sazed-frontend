import type { LiveProject } from "@/api/live";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

import { useLiveNav } from "./liveNav";
import { Section } from "./Section";
import type { PanelSize } from "./size";

const RING = { narrow: "size-9", wide: "size-11" } as const;

type RingTone = "running" | "ready" | "needs_you" | "none";

const RING_STROKE: Record<RingTone, string> = {
  running: "stroke-primary",
  ready: "stroke-muted-foreground",
  needs_you: "stroke-warn",
  none: "stroke-line",
};

const STATE_ORDER: Record<LiveProject["state"], number> = { needs_you: 0, running: 1, ready: 2, quiet: 3 };

function ringTone(project: LiveProject): RingTone {
  if (!project.step) return "none";
  return project.state === "needs_you" || project.state === "running" ? project.state : "ready";
}

function ProgressRing({ done, total, tone, size }: { done: number; total: number; tone: RingTone; size: PanelSize }) {
  const r = 14;
  const c = 2 * Math.PI * r;
  const share = total ? Math.min(1, done / total) : 0;
  return (
    <svg
      viewBox="0 0 36 36"
      className={cn("flex-none -rotate-90", RING[size])}
      role="img"
      aria-label={tone === "none" ? "no step in progress" : `${done} of ${total} cards done`}
    >
      <circle
        cx="18"
        cy="18"
        r={r}
        fill="none"
        strokeWidth="4"
        strokeDasharray={tone === "none" ? "3 4" : undefined}
        className={tone === "needs_you" ? "stroke-warn/25" : "stroke-line"}
      />
      {share > 0 && (
        <circle
          cx="18"
          cy="18"
          r={r}
          fill="none"
          strokeWidth="4"
          strokeLinecap="round"
          strokeDasharray={`${share * c} ${c}`}
          className={RING_STROKE[tone]}
        />
      )}
    </svg>
  );
}

function ProjectTile({ project, size }: { project: LiveProject; size: PanelSize }) {
  const { step } = project;
  const nav = useLiveNav();
  return (
    <Button
      variant="outline"
      onClick={() => nav.openItem({ kind: "project", id: project.slug })}
      className={cn(
        "relative h-auto min-w-0 justify-start gap-3 rounded-lg px-3 py-2.5 text-left whitespace-normal",
        project.state === "needs_you" && "border-warn/50",
      )}
    >
      <ProgressRing done={step?.done ?? 0} total={step?.total ?? 0} tone={ringTone(project)} size={size} />
      <span className="flex min-w-0 flex-1 flex-col items-start">
        <span className="max-w-full truncate text-body font-medium text-ink">{project.title}</span>
        <span className="max-w-full truncate text-caption font-normal text-muted-foreground tabular-nums">
          {step ? `Step ${step.position} · ${step.done} of ${step.total}` : "No step in progress"}
        </span>
      </span>
      {project.state === "needs_you" && (
        <span role="img" aria-label="needs you" className="absolute top-2 right-2 size-2 rounded-full bg-warn" />
      )}
    </Button>
  );
}

export function Projects({ projects, size }: { projects: LiveProject[]; size: PanelSize }) {
  if (projects.length === 0) return null;
  return (
    <Section title="Projects" aside="this step">
      <div className={cn("grid grid-cols-2", size === "wide" ? "gap-3" : "gap-2")}>
        {[...projects].sort((a, b) => STATE_ORDER[a.state] - STATE_ORDER[b.state]).map((p) => (
          <ProjectTile key={p.slug} project={p} size={size} />
        ))}
      </div>
    </Section>
  );
}
