import type { ReactNode } from "react";
import { CirclePause, Server, Terminal, Workflow, Zap } from "lucide-react";

import type { LiveUnit, LiveUnitKind } from "@/api/live";
import { ListRow, ListSection } from "@/components/system";
import { cn } from "@/lib/utils";

import { plural, span } from "./format";
import { Section } from "./Section";
import type { PanelSize } from "./size";

const KIND_ICON = { session: Terminal, job: Server, dispatch: Workflow, automation: Zap } as const;
const KIND_WORD: Record<LiveUnitKind, string> = {
  session: "Claude session",
  job: "Worker job",
  dispatch: "Dispatch",
  automation: "Automation",
};

const PULSE_CAP = 8;
const PULSE_SIZE = {
  narrow: { height: 20, bar: "w-[3px]", gap: "gap-0.5", baseline: "w-9" },
  wide: { height: 36, bar: "w-1", gap: "gap-[3px]", baseline: "w-14" },
} as const;

function Pulse({ counts, quiet, size }: { counts: number[]; quiet: boolean; size: PanelSize }) {
  const { height, bar, gap } = PULSE_SIZE[size];
  const total = counts.reduce((a, b) => a + b, 0);
  return (
    <span
      role="img"
      aria-label={`${total} events in the last 5 minutes`}
      className={cn("flex items-end", total === 0 && quiet ? "gap-0" : gap)}
      style={{ height }}
    >
      {counts.map((count, i) => (
        <i
          key={i}
          className={cn("block rounded-[1px] transition-[height] duration-700 ease-out", bar, quiet ? "bg-warn" : "bg-primary")}
          style={{ height: count === 0 ? 2 : Math.max(3, Math.round((Math.min(count, PULSE_CAP) / PULSE_CAP) * height)) }}
        />
      ))}
    </span>
  );
}

function NoPulse({ size }: { size: PanelSize }) {
  const { height, baseline } = PULSE_SIZE[size];
  return (
    <span role="img" aria-label="no step data" title="no step data" className="flex items-end" style={{ height }}>
      <span className={cn("block border-b-2 border-dotted border-muted-foreground", baseline)} />
    </span>
  );
}

function UnitPulse({ unit, size }: { unit: LiveUnit; size: PanelSize }) {
  if (!unit.has_activity_data) return <NoPulse size={size} />;
  return <Pulse counts={unit.pulse} quiet={unit.quiet} size={size} />;
}

function UnitIcon({ unit }: { unit: LiveUnit }) {
  const Icon = KIND_ICON[unit.kind];
  return <Icon aria-hidden="true" className={unit.quiet ? "text-warn" : "text-ink-2"} />;
}

function subline(unit: LiveUnit): string {
  if (unit.quiet) return `Quiet ${span(unit.quiet_s)} · may be stuck`;
  return unit.doing ?? KIND_WORD[unit.kind];
}

function UnitRow({ unit, elapsed }: { unit: LiveUnit; elapsed: number }) {
  return (
    <ListRow
      leading={<UnitIcon unit={unit} />}
      title={unit.title}
      description={<span className={cn("block truncate", unit.quiet && "text-warn")}>{subline(unit)}</span>}
      meta={
        <>
          <UnitPulse unit={unit} size="narrow" />
          <span className="font-mono">{span(elapsed)}</span>
        </>
      }
    />
  );
}

function UnitCard({ unit, elapsed }: { unit: LiveUnit; elapsed: number }) {
  return (
    <div className="flex items-center gap-4 rounded-lg border border-line bg-surface px-4 py-2.5">
      <span className="grid size-9 flex-none place-items-center rounded-md bg-raised">
        <UnitIcon unit={unit} />
      </span>
      <span className="flex min-w-0 flex-1 flex-col items-start gap-0.5">
        <span className="max-w-full truncate text-body font-medium text-ink">{unit.title}</span>
        <span className={cn("max-w-full truncate text-meta", unit.quiet ? "text-warn" : "text-ink-2")}>{subline(unit)}</span>
      </span>
      <span className="flex flex-none flex-col items-end gap-1">
        <UnitPulse unit={unit} size="wide" />
        <span className="font-mono text-caption text-muted-foreground">{span(elapsed)}</span>
      </span>
    </div>
  );
}

interface RunningProps {
  loaded: boolean;
  units: LiveUnit[];
  paused: number;
  size: PanelSize;
  sinceReceipt: number;
  pill?: ReactNode;
}

export function Running({ loaded, units, paused, size, sinceReceipt, pill }: RunningProps) {
  return (
    <Section title="Running now" count={loaded ? units.length : undefined} aside={pill ?? "last 5 min"}>
      {units.length === 0 && loaded && <p className="px-0.5 text-meta text-ink-2">Nothing is running right now.</p>}
      {units.length > 0 && size === "wide" && (
        <div className="grid gap-3 @[640px]:grid-cols-2 @[1000px]:grid-cols-1 @[1200px]:grid-cols-2">
          {units.map((u) => (
            <UnitCard key={`${u.kind}:${u.id}`} unit={u} elapsed={u.elapsed_s + sinceReceipt} />
          ))}
        </div>
      )}
      {units.length > 0 && size === "narrow" && (
        <ListSection>
          {units.map((u) => (
            <UnitRow key={`${u.kind}:${u.id}`} unit={u} elapsed={u.elapsed_s + sinceReceipt} />
          ))}
        </ListSection>
      )}
      {paused > 0 && (
        <span className="flex w-fit items-center gap-1.5 px-0.5 text-caption text-muted-foreground">
          <CirclePause aria-hidden="true" className="size-3.5" />
          {plural(paused, "session", "sessions")} paused
        </span>
      )}
    </Section>
  );
}
