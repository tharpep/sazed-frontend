import { useEffect, useRef, useState, type ReactNode } from "react";
import { Server, Terminal, Workflow, Zap } from "lucide-react";

import { ApiError } from "@/api/client";
import type { LiveComputer, LiveOpenState, LiveOpenUnit, LiveUnitKind } from "@/api/live";
import { getSession, type SessionDetail, type SessionStep } from "@/api/sessions";
import { ListMore, ListRow, ListSection, SectionHead } from "@/components/system";
import { Button } from "@/components/ui/button";
import { currentPart, fromRuns, fromSession, planOf, type Trail, type TrailState } from "@/features/steps/model";
import { TrailLine, TrailMap } from "@/features/steps/Trail";
import { cn } from "@/lib/utils";

import { plural, secondsBetween, span } from "./format";
import { useLiveNav } from "./liveNav";

const KIND_ICON = { session: Terminal, job: Server, dispatch: Workflow, automation: Zap } as const;
const KIND_WORD: Record<LiveUnitKind, string> = { session: "Claude session", job: "Worker job", dispatch: "Dispatch", automation: "Automation" };
const STATE_WORD: Record<LiveOpenState, string> = { needs_you: "Needs you", working: "Working", your_turn: "Idle" };
const PAST_WORD: Record<LiveOpenState, string> = { needs_you: "Needed you", working: "Was working", your_turn: "Was idle" };
const STATE_TONE: Record<LiveOpenState, string> = { needs_you: "text-warn", working: "text-primary", your_turn: "text-ink-2" };
const STATE_DOT: Record<LiveOpenState, string> = { needs_you: "bg-warn", working: "bg-primary", your_turn: "bg-muted-foreground" };
const ORDER: Record<LiveOpenState, number> = { needs_you: 0, working: 1, your_turn: 2 };

const STEP = /^Step \d+ of \d+: /;
const NO_STEP_AFTER_S = 15 * 60;
const LONG_AFTER_S = 2 * 3600;
const YOUR_TURN_SHOWN = 3;
const CUT_AFTER = 40;
const DOTS_SHOWN = 5;
const PULSE_CAP = 8;
const PULSE_H = 16;

export function Pulse({ counts }: { counts: number[] }) {
  return (
    <span role="img" aria-label={`${counts.reduce((a, b) => a + b, 0)} steps in the last 5 minutes`} className="flex items-end gap-0.5" style={{ height: PULSE_H }}>
      {counts.map((count, i) => (
        <i
          key={i}
          className="block w-[3px] rounded-[1px] bg-primary transition-[height] duration-700 ease-out"
          style={{ height: count === 0 ? 2 : Math.max(3, Math.round((Math.min(count, PULSE_CAP) / PULSE_CAP) * PULSE_H)) }}
        />
      ))}
    </span>
  );
}

function Helpers({ unit }: { unit: LiveOpenUnit }) {
  if (unit.helpers.length === 0) return null;
  return (
    <span className="flex items-center gap-1.5 whitespace-nowrap">
      <span aria-hidden="true" className="flex gap-1">
        {unit.helpers.slice(0, DOTS_SHOWN).map((_, i) => (
          <i key={i} className="block size-1.5 animate-pulse rounded-full bg-primary motion-reduce:animate-none" />
        ))}
      </span>
      {plural(unit.helpers.length, "helper", "helpers")} working
    </span>
  );
}

const stillFor = (unit: LiveOpenUnit, asOfMs: number) =>
  unit.state === "working" && unit.kind !== "automation" && unit.last_step_at ? secondsBetween(unit.last_step_at, asOfMs) : 0;

function rank(unit: LiveOpenUnit, asOfMs: number): number {
  if (unit.state === "working" && stillFor(unit, asOfMs) > LONG_AFTER_S) return 0.5;
  return ORDER[unit.state];
}

function summary(units: LiveOpenUnit[]): { text: string; warn: boolean } | null {
  const count = (state: LiveOpenState) => units.filter((u) => u.state === state).length;
  const asking = count("needs_you");
  if (asking > 0) return { text: `${asking} ${asking === 1 ? "needs" : "need"} you`, warn: true };
  return count("working") > 0 ? { text: `${count("working")} working`, warn: false } : null;
}

function line(unit: LiveOpenUnit, asOfMs: number, lost: boolean, part?: string): { text: string; warn: boolean } {
  if (unit.state === "needs_you" && lost) return { text: "It was waiting for you", warn: false };
  if (unit.state === "needs_you") return { text: unit.asks ?? "Waits for your answer", warn: true };
  if (unit.state === "your_turn") return { text: unit.doing ? `Last on: ${unit.doing.replace(STEP, "")}` : "Finished its turn", warn: false };
  const still = lost ? 0 : stillFor(unit, asOfMs);
  if (still > LONG_AFTER_S) return { text: "May be stuck", warn: true };
  if (still > NO_STEP_AFTER_S) return { text: `No new step for ${span(still)}`, warn: false };
  return { text: part ?? unit.doing ?? KIND_WORD[unit.kind], warn: false };
}

function underRow(unit: LiveOpenUnit, lost: boolean, stuck: boolean): Trail | null {
  if (lost || unit.state === "your_turn") return null;
  const state: TrailState = unit.state === "needs_you" ? "asks" : stuck ? "stuck" : "working";
  const plan = planOf(unit.plan, []);
  if (plan) return { plan, steps: [], state };
  const steps = fromRuns(unit.trail ?? [], state === "working");
  return steps.length > 0 ? { steps, state } : null;
}

const mainSteps = (detail: SessionDetail) => detail.agents.find((a) => a.agent_id === null)?.steps ?? [];

export type KeptSteps = Map<string, SessionStep[]>;

function useSteps(id: string, stamp: string | null, kept: KeptSteps) {
  const [seen, setSeen] = useState<{ steps: SessionStep[] | null; failed: boolean }>(() => ({ steps: kept.get(id) ?? null, failed: false }));
  const [tries, setTries] = useState(0);
  const sent = useRef(0);
  const applied = useRef(0);
  useEffect(() => {
    const n = ++sent.current;
    const isNews = () => {
      if (n < applied.current) return false;
      applied.current = n;
      return true;
    };
    getSession(id).then(
      (detail) => {
        if (!isNews()) return;
        const steps = mainSteps(detail);
        kept.set(id, steps);
        setSeen({ steps, failed: false });
      },
      (error) => {
        if (!isNews()) return;
        const none = error instanceof ApiError && error.status === 404;
        setSeen((prev) => (prev.steps?.length ? prev : { steps: none ? [] : null, failed: !none }));
      },
    );
  }, [id, stamp, tries, kept]);
  return {
    ...seen,
    retry: () => {
      setSeen({ steps: null, failed: false });
      setTries((n) => n + 1);
    },
  };
}

function Steps({ unit, kept, lost }: { unit: LiveOpenUnit; kept: KeptSteps; lost: boolean }) {
  const { steps: seen, failed, retry } = useSteps(unit.id, unit.last_step_at, kept);
  const live = unit.state === "working" && !lost;
  const steps = seen && fromSession(seen, live);
  const title = unit.state === "needs_you" ? "Before this" : "Last steps";
  const state: TrailState = unit.state === "needs_you" ? "asks" : live ? "working" : "still";
  const plan = planOf(unit.plan, steps ?? []);
  const failure = failed && (
    <span className="flex items-center gap-3">
      Couldn&apos;t load its steps
      <Button variant="outline" size="sm" className="phone:min-h-11" onClick={retry}>
        Try again
      </Button>
    </span>
  );
  if (plan)
    return (
      <div className="flex flex-col gap-2">
        {failure}
        <TrailMap run={{ plan, steps: steps ?? [], state }} />
      </div>
    );
  if (failure) return failure;
  if (!steps) return <span>Loading its last steps…</span>;
  if (steps.length === 0) return <span>No steps yet</span>;
  return (
    <div className="flex flex-col gap-2">
      <h3 className="text-caption text-muted-foreground">{title}</h3>
      <TrailMap run={{ steps, state }} />
    </div>
  );
}

export function Opened({ unit, nowMs, lost, kept, flat }: { unit: LiveOpenUnit; nowMs: number; lost: boolean; kept: KeptSteps; flat?: boolean }) {
  const full = unit.state === "needs_you" ? unit.asks : planOf(unit.plan, []) ? null : unit.doing;
  const waits = unit.state !== "working";
  return (
    <div className={cn("flex flex-col gap-3 text-meta text-ink-2", !flat && "border-t border-line px-3 py-3 pl-11 md:px-4 md:pl-12")}>
      {full && (flat || full.length > CUT_AFTER) && <p className="text-ink [overflow-wrap:anywhere]">{full}</p>}
      {lost && <p>Wake the {unit.computer} first, then carry on there.</p>}
      {waits && !lost && (
        <p>
          {unit.state === "needs_you" ? "See the request and answer it" : "Carry on"} on the {unit.computer ?? "computer it runs on"}, or in the Claude app on your phone if Remote Control is on.
        </p>
      )}
      {!lost && unit.helpers.length > 0 && (
        <ul aria-label="Helpers" className="flex flex-col gap-1">
          {unit.helpers.map((helper, i) => (
            <li key={i} className="flex justify-between gap-3">
              <span className="flex items-center gap-1.5">
                <i aria-hidden="true" className="block size-1.5 rounded-full bg-primary" />
                Helper: {helper.name}
              </span>
              <span className="font-mono text-caption text-muted-foreground">{span(secondsBetween(helper.since, nowMs))}</span>
            </li>
          ))}
        </ul>
      )}
      <Steps unit={unit} kept={kept} lost={lost} />
    </div>
  );
}

interface RowProps {
  unit: LiveOpenUnit;
  asOfMs: number;
  nowMs: number;
  lost: boolean;
  open?: boolean;
  onToggle: () => void;
  kept: KeptSteps;
}

export function Row({ unit, asOfMs, nowMs, lost, open, onToggle, kept }: RowProps) {
  const nav = useLiveNav();
  const Icon = KIND_ICON[unit.kind];
  const stuck = !lost && stillFor(unit, asOfMs) > LONG_AFTER_S;
  const trail = underRow(unit, lost, stuck);
  const plan = unit.state === "working" ? trail?.plan : undefined;
  const at = plan ? currentPart(plan) : 0;
  const { text, warn } = line(unit, asOfMs, lost, plan?.[at].title);
  const asks = unit.state === "needs_you" && !lost;
  const from = stuck ? unit.last_step_at : unit.since;
  const time = from && span(secondsBetween(from, nowMs));
  const opens = unit.kind === "session";
  const tap = opens ? onToggle : unit.kind === "job" ? () => nav.openItem({ kind: "job", id: unit.id }) : undefined;
  return (
    <div className={cn(asks && "bg-warn/10")}>
      <ListRow
        leading={<Icon aria-label={KIND_WORD[unit.kind]} className={asks ? "text-warn" : "text-ink-2"} />}
        title={unit.title}
        wrap={asks}
        description={
          <span className={cn(!asks && "block truncate", warn && !lost && "text-warn")}>
            {plan && <span className="mr-2 font-mono text-caption text-muted-foreground">{`${at + 1}/${plan.length}`}</span>}
            {text}
          </span>
        }
        detail={
          !lost && (
            <>
              {trail && <TrailLine run={trail} className="my-1" />}
              <Helpers unit={unit} />
            </>
          )
        }
        value={
          <span className={cn("flex items-center gap-1.5 text-meta font-medium", lost ? "text-muted-foreground" : stuck ? "text-warn" : STATE_TONE[unit.state])}>
            {!lost && <i aria-hidden="true" className={cn("block size-1.5 rounded-full", stuck ? "bg-warn" : STATE_DOT[unit.state])} />}
            {lost ? PAST_WORD[unit.state] : stuck ? "No steps" : STATE_WORD[unit.state]}
            {!lost && time && <span className={cn("font-mono text-caption font-normal", asks ? "text-ink-2" : "text-muted-foreground")}>{time}</span>}
          </span>
        }
        meta={!lost && unit.state === "working" && !stuck && unit.pulse && <Pulse counts={unit.pulse} />}
        onClick={tap}
        expanded={opens ? open : undefined}
      />
      {open && <Opened unit={unit} nowMs={nowMs} lost={lost} kept={kept} />}
    </div>
  );
}

interface RunningNowProps {
  units: LiveOpenUnit[];
  computers: LiveComputer[];
  silent: LiveComputer[];
  loaded: boolean;
  asOfMs: number;
  nowMs: number;
  pill?: ReactNode;
}

export function RunningNow({ units, computers, silent, loaded, asOfMs, nowMs, pill }: RunningNowProps) {
  const [all, setAll] = useState(false);
  const [opened, setOpened] = useState<ReadonlySet<string>>(new Set());
  const [kept] = useState<KeptSteps>(() => new Map());
  const toggle = (id: string) => {
    const next = new Set(opened);
    if (next.delete(id)) kept.delete(id);
    else next.add(id);
    setOpened(next);
  };
  const isLost = (unit: LiveOpenUnit) => silent.some((c) => c.name === unit.computer);
  const ranked = [...units].sort((a, b) => Number(isLost(a)) - Number(isLost(b)) || rank(a, asOfMs) - rank(b, asOfMs));
  const known = ranked.filter((u) => !isLost(u));
  const lost = ranked.filter(isLost);
  const asking = known.filter((u) => u.state === "needs_you");
  const working = known.filter((u) => u.state === "working");
  const turns = known.filter((u) => u.state === "your_turn");
  const shownTurns = all || turns.length <= YOUR_TURN_SHOWN + 1 ? turns : turns.filter((u, i) => i < YOUR_TURN_SHOWN || opened.has(u.id));
  const row = (unit: LiveOpenUnit) => (
    <Row key={`${unit.kind}:${unit.id}`} unit={unit} asOfMs={asOfMs} nowMs={nowMs} lost={isLost(unit)} open={opened.has(unit.id)} onToggle={() => toggle(unit.id)} kept={kept} />
  );
  const told = summary(known);
  const lostAsking = (computer: LiveComputer) => lost.some((u) => u.computer === computer.name && u.state === "needs_you");
  const silence = (computer: LiveComputer) => (
    <div key={computer.name} className="flex flex-col gap-2">
      <p className="px-0.5 text-meta text-warn">
        No word from the {computer.name} for {span(secondsBetween(computer.heard_at, nowMs))}. It may be asleep or off. This is what it last said.
      </p>
      {lost.some((u) => u.computer === computer.name) && <ListSection>{lost.filter((u) => u.computer === computer.name).map(row)}</ListSection>}
    </div>
  );
  const early = silent.filter(lostAsking);
  const rest = working.length + turns.length > 0 && (
    <>
      {working.map(row)}
      {shownTurns.map(row)}
      {turns.length > shownTurns.length && <ListMore count={turns.length - shownTurns.length} onClick={() => setAll(true)} />}
    </>
  );
  const heard = computers.map((c) => `The ${c.name} reported ${span(secondsBetween(c.heard_at, nowMs))} ago.`).join(" ");
  return (
    <section className="flex flex-col gap-2">
      <div className="flex min-h-8 items-center justify-between gap-3 phone:min-h-11">
        <div className="flex items-baseline gap-2">
          <SectionHead title="Running now" />
          {told && <span className={cn("text-meta", told.warn ? "font-medium text-warn" : "text-muted-foreground")}>{told.text}</span>}
        </div>
        {pill}
      </div>
      {loaded && units.length === 0 && silent.length === 0 && <p className="px-0.5 text-meta text-ink-2">No open sessions and no jobs running. {heard}</p>}
      {early.length === 0 ? (
        known.length > 0 && (
          <ListSection>
            {asking.map(row)}
            {rest}
          </ListSection>
        )
      ) : (
        <>
          {asking.length > 0 && <ListSection>{asking.map(row)}</ListSection>}
          {early.map(silence)}
          {rest && <ListSection>{rest}</ListSection>}
        </>
      )}
      {silent.filter((c) => !lostAsking(c)).map(silence)}
    </section>
  );
}
