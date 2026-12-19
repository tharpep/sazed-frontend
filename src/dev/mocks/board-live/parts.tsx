import type { ReactNode } from "react";
import { Hand, Server, Terminal, TriangleAlert, Zap } from "lucide-react";

import { Fold, ListRow, ListSection, SectionHead, StatusPill } from "@/components/system";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { MAPS, PROJECTS, PULSE_CAP, isQuietProject, span, type MapRow, type ProjectRow, type Unit } from "./data";
import type { LiveBoard, NeedsYou as NeedsYouRow } from "./sim";

const noop = () => undefined;

export type PanelSize = "narrow" | "wide";

const KIND_ICON = { session: Terminal, job: Server, automation: Zap } as const;

function UnitIcon({ unit }: { unit: Unit }) {
  const Icon = unit.quietS !== null ? TriangleAlert : KIND_ICON[unit.kind];
  return <Icon aria-hidden="true" className={unit.quietS !== null ? "text-warn" : "text-ink-2"} />;
}

const PULSE_SIZE = {
  narrow: { height: 20, bar: "w-[3px]", gap: "gap-0.5" },
  wide: { height: 36, bar: "w-1", gap: "gap-[3px]" },
} as const;

/** Twelve bars, one per 25 s bucket over the last 5 minutes; a bar's height is its event count. */
export function Pulse({ counts, tone, size }: { counts: number[]; tone: "active" | "quiet"; size: PanelSize }) {
  const { height, bar, gap } = PULSE_SIZE[size];
  const total = counts.reduce((a, b) => a + b, 0);
  return (
    <span role="img" aria-label={`${total} events in the last 5 minutes`} className={cn("flex items-end", gap)} style={{ height }}>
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

function subline(unit: Unit): string {
  if (unit.quietS !== null) return `Quiet ${span(unit.quietS)} · may be stuck`;
  return `${unit.source} · ${unit.step}`;
}

function UnitRow({ unit }: { unit: Unit }) {
  const quiet = unit.quietS !== null;
  return (
    <ListRow
      leading={<UnitIcon unit={unit} />}
      title={unit.title}
      description={<span className={cn("block truncate", quiet && "text-warn")}>{subline(unit)}</span>}
      meta={
        <>
          <Pulse counts={unit.counts} tone={quiet ? "quiet" : "active"} size="narrow" />
          <span className="font-mono">{span(unit.elapsedS)}</span>
        </>
      }
      onClick={noop}
    />
  );
}

function UnitCard({ unit }: { unit: Unit }) {
  const quiet = unit.quietS !== null;
  return (
    <Button variant="outline" onClick={noop} className="h-auto w-full justify-start gap-4 rounded-lg px-4 py-3 text-left whitespace-normal">
      <span className="grid size-9 flex-none place-items-center rounded-md bg-raised">
        <UnitIcon unit={unit} />
      </span>
      <span className="flex min-w-0 flex-1 flex-col items-start gap-0.5">
        <span className="max-w-full truncate text-body font-medium text-ink">{unit.title}</span>
        <span className={cn("max-w-full truncate text-meta font-normal", quiet ? "text-warn" : "text-ink-2")}>{subline(unit)}</span>
      </span>
      <span className="flex flex-none flex-col items-end gap-1">
        <Pulse counts={unit.counts} tone={quiet ? "quiet" : "active"} size="wide" />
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

export function NeedsYou({ needs }: { needs: NeedsYouRow }) {
  return (
    <Button
      variant="outline"
      onClick={noop}
      className="h-auto w-full justify-start gap-3 rounded-lg border-warn/40 bg-warn/10 px-3 py-2.5 text-left whitespace-normal hover:bg-warn/15 phone:min-h-11"
    >
      <Hand aria-hidden="true" className="size-5 flex-none text-warn" />
      <span className="flex min-w-0 flex-1 flex-col items-start">
        <span className="max-w-full truncate text-body font-medium text-ink">{needs.text}</span>
        <span className="max-w-full truncate text-meta font-normal text-ink-2">
          {needs.source} · waiting <span className="font-mono">{span(needs.waitedS)}</span>
        </span>
      </span>
    </Button>
  );
}

function RunningNow({ units, size }: { units: Unit[]; size: PanelSize }) {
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
    </Section>
  );
}

const RING = { narrow: "size-9", wide: "size-11" } as const;

/** Cards done out of the current step's total. */
export function ProgressRing({ done, total, tone, size }: { done: number; total: number; tone: "active" | "ready"; size: PanelSize }) {
  const r = 14;
  const c = 2 * Math.PI * r;
  const share = total ? Math.min(1, done / total) : 0;
  return (
    <svg viewBox="0 0 36 36" className={cn("flex-none -rotate-90", RING[size])} role="img" aria-label={`${done} of ${total} cards done`}>
      <circle cx="18" cy="18" r={r} fill="none" strokeWidth="4" className="stroke-line" />
      {share > 0 && (
        <circle
          cx="18"
          cy="18"
          r={r}
          fill="none"
          strokeWidth="4"
          strokeLinecap="round"
          strokeDasharray={`${share * c} ${c}`}
          className={tone === "active" ? "stroke-primary" : "stroke-muted"}
        />
      )}
    </svg>
  );
}

function ProjectTile({ project, size }: { project: ProjectRow; size: PanelSize }) {
  const step = project.step;
  if (!step) return null;
  return (
    <Button variant="outline" onClick={noop} className="h-auto min-w-0 justify-start gap-3 rounded-lg px-3 py-2.5 text-left whitespace-normal">
      <ProgressRing done={step.progress.done} total={step.progress.total} tone={step.status === "in_flight" ? "active" : "ready"} size={size} />
      <span className="flex min-w-0 flex-1 flex-col items-start">
        <span className="max-w-full truncate text-body font-medium text-ink">{project.title}</span>
        <span className="max-w-full truncate text-caption font-normal text-muted tabular-nums">
          Step {step.position} · {step.progress.done} of {step.progress.total}
        </span>
      </span>
    </Button>
  );
}

function Projects({ size, nowMs }: { size: PanelSize; nowMs: number }) {
  const active = PROJECTS.filter((p) => !isQuietProject(p, nowMs));
  const quiet = PROJECTS.filter((p) => isQuietProject(p, nowMs));
  return (
    <Section title="Projects" aside="this step">
      <div className={cn("grid gap-2", size === "wide" ? "grid-cols-4 gap-3" : "grid-cols-2")}>
        {active.map((p) => (
          <ProjectTile key={p.slug} project={p} size={size} />
        ))}
      </div>
      <Fold title="Quiet" summary={quiet.length}>
        <p className="text-meta text-ink-2">{quiet.map((p) => p.title).join(" · ")}</p>
      </Fold>
    </Section>
  );
}

const THUMB: Record<MapRow["id"], ReactNode> = {
  system: (
    <>
      <rect x="4" y="6" width="22" height="12" rx="2" className="stroke-muted" />
      <rect x="34" y="6" width="22" height="12" rx="2" className="stroke-primary" />
      <rect x="64" y="6" width="22" height="12" rx="2" className="stroke-muted" />
      <rect x="34" y="28" width="22" height="12" rx="2" className="stroke-muted" />
      <path d="M26 12h8M56 12h8M45 18v10" className="stroke-muted" />
    </>
  ),
  "agent-stack": (
    <>
      <circle cx="45" cy="10" r="6" className="stroke-primary" />
      <circle cx="20" cy="34" r="6" className="stroke-muted" />
      <circle cx="45" cy="34" r="6" className="stroke-muted" />
      <circle cx="70" cy="34" r="6" className="stroke-muted" />
      <path d="M41 15 24 29M45 16v12M49 15l17 14" className="stroke-muted" />
    </>
  ),
  "board-plan": (
    <>
      <rect x="4" y="18" width="16" height="8" rx="2" className="fill-ok stroke-ok" />
      <rect x="24" y="18" width="16" height="8" rx="2" className="fill-ok stroke-ok" />
      <rect x="44" y="18" width="16" height="8" rx="2" className="stroke-primary" />
      <rect x="64" y="18" width="16" height="8" rx="2" className="stroke-muted" />
    </>
  ),
};

function MapTile({ map, size }: { map: MapRow; size: PanelSize }) {
  return (
    <Button variant="outline" onClick={noop} className="h-auto min-w-0 flex-col items-stretch gap-2 rounded-lg p-2.5 text-left whitespace-normal">
      <span className={cn("block w-full rounded-md bg-bg", size === "wide" ? "h-20" : "h-10")}>
        <svg viewBox="0 0 90 44" fill="none" strokeWidth="1.2" className="size-full" aria-hidden="true">
          {THUMB[map.id]}
        </svg>
      </span>
      <span className="flex flex-col">
        <span className="truncate text-meta font-medium text-ink">{map.title}</span>
        <span className="truncate text-caption font-normal text-muted">updated {map.updatedAgoD}d</span>
      </span>
    </Button>
  );
}

function Maps({ size }: { size: PanelSize }) {
  return (
    <Section title="Maps">
      <div className={cn("grid grid-cols-3", size === "wide" ? "gap-3" : "gap-2")}>
        {MAPS.map((m) => (
          <MapTile key={m.id} map={m} size={size} />
        ))}
      </div>
    </Section>
  );
}

/** The panel's body, from the needs-you strip to Maps. Its parent supplies the scroll and the header. */
export function BoardPanel({ live, size }: { live: LiveBoard; size: PanelSize }) {
  return (
    <div className={cn("flex flex-col gap-5", size === "wide" ? "px-8 py-5" : "px-4 pt-3 pb-6")}>
      {live.needs && <NeedsYou needs={live.needs} />}
      <RunningNow units={live.units} size={size} />
      <Projects size={size} nowMs={live.nowMs} />
      <Maps size={size} />
    </div>
  );
}
