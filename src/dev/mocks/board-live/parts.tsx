import { Fragment, type ReactNode } from "react";
import { CirclePause, Hand, Map as MapIcon, Server, ShieldQuestionMark, Terminal, Workflow, Zap } from "lucide-react";

import type { DoneJob } from "@/api/command";
import { Fold, ListRow, ListSection, SectionHead, StatusPill } from "@/components/system";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import {
  PLANS,
  PULSE_CAP,
  activeProjects,
  agoText,
  parkedProjects,
  projectState,
  span,
  type Blocking,
  type BlockingKind,
  type GetBoardProjectsRow,
  type GuessedNotBlocking,
  type ProjectState,
  type Unit,
} from "./data";
import type { LiveBoard, RecentDone } from "./sim";

const noop = () => undefined;

export type PanelSize = "narrow" | "wide";

const KIND_ICON = { session: Terminal, job: Server, dispatch: Workflow, automation: Zap } as const;

function UnitIcon({ unit }: { unit: Unit }) {
  const Icon = KIND_ICON[unit.kind];
  return <Icon aria-hidden="true" className={unit.quietS !== null ? "text-warn" : "text-ink-2"} />;
}

const PULSE_SIZE = {
  narrow: { height: 20, bar: "w-[3px]", gap: "gap-0.5", baseline: "w-9" },
  wide: { height: 36, bar: "w-1", gap: "gap-[3px]", baseline: "w-14" },
} as const;

export function Pulse({ counts, tone, size }: { counts: number[]; tone: "active" | "quiet"; size: PanelSize }) {
  const { height, bar, gap } = PULSE_SIZE[size];
  const total = counts.reduce((a, b) => a + b, 0);
  return (
    <span role="img" aria-label={`${total} events in the last 5 minutes`} className={cn("flex items-end", total === 0 && tone === "quiet" ? "gap-0" : gap)} style={{ height }}>
      {counts.map((count, i) => (
        <i
          key={i}
          className={cn("block rounded-[1px] transition-[height] duration-700 ease-out", bar, tone === "quiet" ? "bg-warn" : "bg-primary")}
          style={{ height: count === 0 ? 2 : Math.max(3, Math.round((Math.min(count, PULSE_CAP) / PULSE_CAP) * height)) }}
        />
      ))}
    </span>
  );
}

export function NoPulse({ size }: { size: PanelSize }) {
  const { height, baseline } = PULSE_SIZE[size];
  return (
    <span role="img" aria-label="no step data" title="no step data" className="flex items-end" style={{ height }}>
      <span className={cn("block border-b-2 border-dotted border-muted", baseline)} />
    </span>
  );
}

function UnitPulse({ unit, size }: { unit: Unit; size: PanelSize }) {
  if (unit.counts === null) return <NoPulse size={size} />;
  return <Pulse counts={unit.counts} tone={unit.quietS !== null ? "quiet" : "active"} size={size} />;
}

function subline(unit: Unit): string {
  if (unit.quietS !== null) return `Quiet ${span(unit.quietS)} · may be stuck`;
  return `${unit.source} · ${unit.step}`;
}

function UnitRow({ unit }: { unit: Unit }) {
  return (
    <ListRow
      leading={<UnitIcon unit={unit} />}
      title={unit.title}
      description={<span className={cn("block truncate", unit.quietS !== null && "text-warn")}>{subline(unit)}</span>}
      meta={
        <>
          <UnitPulse unit={unit} size="narrow" />
          <span className="font-mono">{span(unit.elapsedS)}</span>
        </>
      }
      onClick={noop}
    />
  );
}

function UnitCard({ unit }: { unit: Unit }) {
  return (
    <Button variant="outline" onClick={noop} className="h-auto w-full justify-start gap-4 rounded-lg px-4 py-2.5 text-left whitespace-normal">
      <span className="grid size-9 flex-none place-items-center rounded-md bg-raised">
        <UnitIcon unit={unit} />
      </span>
      <span className="flex min-w-0 flex-1 flex-col items-start gap-0.5">
        <span className="max-w-full truncate text-body font-medium text-ink">{unit.title}</span>
        <span className={cn("max-w-full truncate text-meta font-normal", unit.quietS !== null ? "text-warn" : "text-ink-2")}>{subline(unit)}</span>
      </span>
      <span className="flex flex-none flex-col items-end gap-1">
        <UnitPulse unit={unit} size="wide" />
        <span className="font-mono text-caption font-normal text-muted">{span(unit.elapsedS)}</span>
      </span>
    </Button>
  );
}

function Section({ title, count, aside, children }: { title: string; count?: number; aside?: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-2">
      <div className="flex items-baseline justify-between gap-3">
        <SectionHead title={title} count={count} />
        {aside && <span className="text-caption text-muted">{aside}</span>}
      </div>
      {children}
    </section>
  );
}

export function LiveStatus({ agoS }: { agoS: number }) {
  return (
    <StatusPill tone="ok" pulse>
      live · last event {agoS}s ago
    </StatusPill>
  );
}

const BLOCKING_ICON: Record<BlockingKind, typeof Hand> = { question: Hand, approval: Server, held: ShieldQuestionMark };

function BlockingRow({ item }: { item: Blocking }) {
  const Icon = BLOCKING_ICON[item.kind];
  return (
    <Button
      variant="ghost"
      onClick={noop}
      className="h-auto w-full justify-start gap-3 rounded-none px-3 py-2.5 text-left whitespace-normal text-ink hover:bg-warn/15 phone:min-h-11"
    >
      <Icon aria-hidden="true" className="size-5 flex-none text-warn" />
      <span className="flex min-w-0 flex-1 flex-col items-start">
        <span className="max-w-full truncate text-body font-medium text-ink">{item.text}</span>
        <span className="max-w-full truncate text-meta font-normal text-ink-2">
          {item.source} · waiting <span className="font-mono">{span(item.waitedS)}</span>
        </span>
      </span>
    </Button>
  );
}

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

function NotBlockingLine({ counts }: { counts: GuessedNotBlocking }) {
  const parts = [
    counts.plans > 0 && `${plural(counts.plans, "plan", "plans")} to approve`,
    counts.readyToMerge > 0 && `${counts.readyToMerge} ready to merge`,
    counts.confirmations > 0 && plural(counts.confirmations, "confirmation", "confirmations"),
  ].filter((p): p is string => Boolean(p));
  return (
    <div className="flex flex-wrap items-center px-0.5 text-meta text-muted">
      {parts.map((part, i) => (
        <Fragment key={part}>
          {i > 0 && <span aria-hidden="true">·</span>}
          <Button variant="ghost" onClick={noop} className="h-auto min-h-9 px-1.5 text-meta font-normal text-ink-2 phone:min-h-10">
            {part}
          </Button>
        </Fragment>
      ))}
    </div>
  );
}

export function NeedsYou({ blocking, notBlocking }: { blocking: Blocking[]; notBlocking: GuessedNotBlocking | null }) {
  if (blocking.length === 0 && !notBlocking) return null;
  return (
    <div className="flex flex-col gap-1">
      {blocking.length > 0 && (
        <div className="flex flex-col divide-y divide-warn/25 overflow-hidden rounded-lg border border-warn/40 bg-warn/10">
          {blocking.map((item) => (
            <BlockingRow key={item.id} item={item} />
          ))}
        </div>
      )}
      {notBlocking && <NotBlockingLine counts={notBlocking} />}
    </div>
  );
}

function RunningNow({ units, paused, size }: { units: Unit[]; paused: number; size: PanelSize }) {
  return (
    <Section title="Running now" count={units.length} aside="last 5 min">
      {size === "wide" ? (
        <div className="grid grid-cols-2 gap-3">
          {units.map((u) => (
            <UnitCard key={u.id} unit={u} />
          ))}
        </div>
      ) : (
        <ListSection>
          {units.map((u) => (
            <UnitRow key={u.id} unit={u} />
          ))}
        </ListSection>
      )}
      {paused > 0 && (
        <Button variant="ghost" onClick={noop} className="h-auto min-h-9 w-fit gap-1.5 px-1.5 text-caption font-normal text-muted">
          <CirclePause aria-hidden="true" className="size-3.5" />
          {plural(paused, "session", "sessions")} paused
        </Button>
      )}
    </Section>
  );
}

const OUTCOME = {
  succeeded: { dot: "bg-ok", label: "Done", title: "text-ink" },
  failed: { dot: "bg-err", label: "Failed", title: "text-err" },
  timed_out: { dot: "bg-warn", label: "Timed out", title: "text-ink" },
} as const satisfies Record<DoneJob["status"], { dot: string; label: string; title: string }>;

function RecentRow({ job, nowMs }: { job: DoneJob; nowMs: number }) {
  const outcome = OUTCOME[job.status];
  return (
    <ListRow
      leading={<span role="img" aria-label={outcome.label} className={cn("size-2 rounded-full", outcome.dot)} />}
      title={<span className={outcome.title}>{job.title}</span>}
      meta={agoText(job.finished_at, nowMs)}
      onClick={noop}
    />
  );
}

function Recent({ recent, nowMs }: { recent: RecentDone; nowMs: number }) {
  return (
    <Section title="Recent">
      <ListSection>
        {recent.rows.map((job) => (
          <RecentRow key={job.job_id} job={job} nowMs={nowMs} />
        ))}
      </ListSection>
      {recent.moreToday > 0 && <span className="px-0.5 text-caption text-muted">{recent.moreToday} more today</span>}
    </Section>
  );
}

const RING = { narrow: "size-9", wide: "size-11" } as const;

type RingTone = "running" | "ready" | "needs_you" | "none";

const RING_STROKE: Record<RingTone, string> = { running: "stroke-primary", ready: "stroke-muted", needs_you: "stroke-warn", none: "stroke-line" };

export function ProgressRing({ done, total, tone, size }: { done: number; total: number; tone: RingTone; size: PanelSize }) {
  const r = 14;
  const c = 2 * Math.PI * r;
  const share = total ? Math.min(1, done / total) : 0;
  return (
    <svg viewBox="0 0 36 36" className={cn("flex-none -rotate-90", RING[size])} role="img" aria-label={tone === "none" ? "no step in progress" : `${done} of ${total} cards done`}>
      <circle cx="18" cy="18" r={r} fill="none" strokeWidth="4" strokeDasharray={tone === "none" ? "3 4" : undefined} className={tone === "needs_you" ? "stroke-warn/25" : "stroke-line"} />
      {share > 0 && (
        <circle cx="18" cy="18" r={r} fill="none" strokeWidth="4" strokeLinecap="round" strokeDasharray={`${share * c} ${c}`} className={RING_STROKE[tone]} />
      )}
    </svg>
  );
}

function ProjectTile({ project, state, size }: { project: GetBoardProjectsRow; state: ProjectState; size: PanelSize }) {
  const step = project.step;
  return (
    <Button
      variant="outline"
      onClick={noop}
      className={cn("relative h-auto min-w-0 justify-start gap-3 rounded-lg px-3 py-2.5 text-left whitespace-normal", state === "needs_you" && "border-warn/50")}
    >
      <ProgressRing done={step?.progress.done ?? 0} total={step?.progress.total ?? 0} tone={state} size={size} />
      <span className="flex min-w-0 flex-1 flex-col items-start">
        <span className="max-w-full truncate text-body font-medium text-ink">{project.title}</span>
        <span className="max-w-full truncate text-caption font-normal text-muted tabular-nums">
          {step ? `Step ${step.position} · ${step.progress.done} of ${step.progress.total}` : "No step in progress"}
        </span>
      </span>
      {state === "needs_you" && <span role="img" aria-label="needs you" className="absolute top-2 right-2 size-2 rounded-full bg-warn" />}
    </Button>
  );
}

function Projects({ size }: { size: PanelSize }) {
  const parked = parkedProjects();
  return (
    <Section title="Projects" aside="this step">
      <div className={cn("grid grid-cols-2", size === "wide" ? "gap-3" : "gap-2")}>
        {activeProjects().map((p) => (
          <ProjectTile key={p.slug} project={p} state={projectState(p)} size={size} />
        ))}
      </div>
      <Fold title="Parked" summary={parked.length}>
        <p className="text-meta text-ink-2">{parked.map((p) => p.title).join(" · ")}</p>
      </Fold>
    </Section>
  );
}

function Maps({ nowMs }: { nowMs: number }) {
  return (
    <Section title="Maps" aside="from active plans">
      <ListSection>
        {PLANS.map((plan) => (
          <ListRow
            key={plan.id}
            leading={<MapIcon aria-hidden="true" className="text-ink-2" />}
            title={plan.title}
            meta={plan.last_saved_at ? `saved ${agoText(plan.last_saved_at, nowMs)}` : undefined}
            onClick={noop}
          />
        ))}
      </ListSection>
    </Section>
  );
}

export function BoardPanel({ live, size }: { live: LiveBoard; size: PanelSize }) {
  const needs = <NeedsYou blocking={live.blocking} notBlocking={live.notBlocking} />;
  const running = <RunningNow units={live.units} paused={live.paused} size={size} />;
  const recent = <Recent recent={live.recent} nowMs={live.nowMs} />;
  if (size === "narrow") {
    return (
      <div className="flex flex-col gap-5 px-4 pt-3 pb-6">
        {needs}
        {running}
        {recent}
        <Projects size={size} />
        <Maps nowMs={live.nowMs} />
      </div>
    );
  }
  return (
    <div className="flex flex-col gap-4 px-8 pb-4">
      {needs}
      <div className="grid grid-cols-[3fr_2fr] items-start gap-8">
        <div className="flex flex-col gap-4">
          {running}
          {recent}
        </div>
        <div className="flex flex-col gap-4">
          <Projects size={size} />
          <Maps nowMs={live.nowMs} />
        </div>
      </div>
    </div>
  );
}
