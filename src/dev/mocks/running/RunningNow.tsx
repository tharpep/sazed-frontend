import { useEffect, useState, type ReactNode } from "react";
import { Server, Terminal, Workflow, Zap } from "lucide-react";

import { apiFetch } from "@/api/client";
import type { LiveUnitKind } from "@/api/live";
import { ListMore, ListRow, ListSection, SectionHead } from "@/components/system";
import { Button } from "@/components/ui/button";
import { Section } from "@/features/live/Section";
import { ago, plural, secondsBetween, span } from "@/features/live/format";
import { cn } from "@/lib/utils";

import type { Closed, Computer, OpenState, OpenUnit, Step } from "./types";

const KIND_ICON = { session: Terminal, job: Server, dispatch: Workflow, automation: Zap } as const;
const KIND_WORD: Record<LiveUnitKind, string> = { session: "Claude session", job: "Worker job", dispatch: "Dispatch", automation: "Automation" };
const STATE_WORD: Record<OpenState, string> = { needs_you: "Needs you", working: "Working", your_turn: "Idle" };
const PAST_WORD: Record<OpenState, string> = { needs_you: "Needed you", working: "Was working", your_turn: "Was idle" };
const STATE_TONE: Record<OpenState, string> = { needs_you: "text-warn", working: "text-primary", your_turn: "text-ink-2" };
const STATE_DOT: Record<OpenState, string> = { needs_you: "bg-warn", working: "bg-primary", your_turn: "bg-muted-foreground" };
const ORDER: Record<OpenState, number> = { needs_you: 0, working: 1, your_turn: 2 };

const STEP = /^Step \d+ of \d+: /;
export const SILENT_AFTER_S = 60;
const NO_STEP_AFTER_S = 15 * 60;
const LONG_AFTER_S = 2 * 3600;
const YOUR_TURN_SHOWN = 3;
const CUT_AFTER = 40;
const DOTS_SHOWN = 5;
const PULSE_CAP = 8;
const PULSE_H = 16;

function Pulse({ counts }: { counts: number[] }) {
  return (
    <span role="img" aria-label={`${counts.reduce((a, b) => a + b, 0)} steps in the last 5 minutes`} className="flex items-end gap-0.5" style={{ height: PULSE_H }}>
      {counts.map((count, i) => (
        <i
          key={i}
          className={"block w-[3px] rounded-[1px] bg-primary transition-[height] duration-700 ease-out"}
          style={{ height: count === 0 ? 2 : Math.max(3, Math.round((Math.min(count, PULSE_CAP) / PULSE_CAP) * PULSE_H)) }}
        />
      ))}
    </span>
  );
}

function Helpers({ unit }: { unit: OpenUnit }) {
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

const stillFor = (unit: OpenUnit, nowMs: number) =>
  unit.state === "working" && unit.kind !== "automation" && unit.last_step_at ? secondsBetween(unit.last_step_at, nowMs) : 0;

function rank(unit: OpenUnit, nowMs: number): number {
  if (unit.state === "working" && stillFor(unit, nowMs) > LONG_AFTER_S) return 0.5;
  return ORDER[unit.state];
}

function summary(units: OpenUnit[]): { text: string; warn: boolean } | null {
  const count = (state: OpenState) => units.filter((u) => u.state === state).length;
  const asking = count("needs_you");
  if (asking > 0) return { text: `${asking} ${asking === 1 ? "needs" : "need"} you`, warn: true };
  return count("working") > 0 ? { text: `${count("working")} working`, warn: false } : null;
}

function line(unit: OpenUnit, nowMs: number, lost: boolean): { text: string; warn: boolean } {
  if (unit.state === "needs_you" && lost) return { text: "It was waiting for you", warn: false };
  if (unit.state === "needs_you") return { text: unit.asks ?? "Waits for your answer", warn: true };
  if (unit.state === "your_turn") return { text: unit.doing ? `Last on: ${unit.doing.replace(STEP, "")}` : "Finished its turn", warn: false };
  const still = lost ? 0 : stillFor(unit, nowMs);
  if (still > LONG_AFTER_S) return { text: "May be stuck", warn: true };
  if (still > NO_STEP_AFTER_S) return { text: `No new step for ${span(still)}`, warn: false };
  return { text: unit.doing ?? KIND_WORD[unit.kind], warn: false };
}

function useSteps(id: string) {
  const [seen, setSeen] = useState<{ steps: Step[] | null; failed: boolean }>({ steps: null, failed: false });
  const [tries, setTries] = useState(0);
  useEffect(() => {
    let left = false;
    apiFetch(`/sessions/${id}`).then(
      (got) => !left && setSeen({ steps: (got as { steps: Step[] }).steps, failed: false }),
      () => !left && setSeen({ steps: null, failed: true }),
    );
    return () => {
      left = true;
    };
  }, [id, tries]);
  return {
    ...seen,
    retry: () => {
      setSeen({ steps: null, failed: false });
      setTries((n) => n + 1);
    },
  };
}

function Steps({ id, title, nowMs }: { id: string; title: string; nowMs: number }) {
  const { steps, failed, retry } = useSteps(id);
  if (failed)
    return (
      <span className="flex items-center gap-3">
        Couldn&apos;t load its steps
        <Button variant="outline" size="sm" className="phone:min-h-11" onClick={retry}>
          Try again
        </Button>
      </span>
    );
  if (!steps) return <span>Loading its last steps…</span>;
  if (steps.length === 0) return <span>No steps yet</span>;
  return (
    <div className="flex flex-col gap-1">
      <h3 className="text-caption text-muted-foreground">{title}</h3>
      <ol className="flex flex-col gap-1">
      {steps.map((step) => (
        <li key={step.at + step.text} className="flex items-baseline justify-between gap-3">
          <span className={cn("min-w-0 truncate", step.failed ? "text-err" : "text-ink-2")}>
            {step.text}
            {step.failed && ", failed"}
          </span>
          <span className="flex-none font-mono text-caption text-muted-foreground">{span(secondsBetween(step.at, nowMs))} ago</span>
        </li>
      ))}
      </ol>
    </div>
  );
}

function Opened({ unit, nowMs, lost }: { unit: OpenUnit; nowMs: number; lost: boolean }) {
  const full = unit.state === "needs_you" ? unit.asks : unit.doing;
  const waits = unit.kind === "session" && unit.state !== "working";
  return (
    <div className="flex flex-col gap-3 border-t border-line px-3 py-3 pl-11 text-meta text-ink-2 md:px-4 md:pl-12">
      {full && full.length > CUT_AFTER && <p className="text-ink [overflow-wrap:anywhere]">{full}</p>}
      {lost && <p>Wake the {unit.computer} first, then carry on there.</p>}
      {waits && !lost && (
        <p>
          {unit.state === "needs_you" ? "See the request and answer it" : "Carry on"} on the {unit.computer ?? "computer it runs on"}, or in the Claude app on your phone if Remote Control is on.
        </p>
      )}
      {unit.helpers.length > 0 && (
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
      <Steps id={unit.id} title={unit.state === "needs_you" ? "Before this" : "Last steps"} nowMs={nowMs} />
    </div>
  );
}

function Row({ unit, nowMs, lost }: { unit: OpenUnit; nowMs: number; lost: boolean }) {
  const [open, setOpen] = useState(false);
  const Icon = KIND_ICON[unit.kind];
  const { text, warn } = line(unit, nowMs, lost);
  const stuck = !lost && stillFor(unit, nowMs) > LONG_AFTER_S;
  const asks = unit.state === "needs_you" && !lost;
  const from = stuck ? unit.last_step_at : unit.since;
  const time = from && span(secondsBetween(from, nowMs));
  return (
    <div className={cn(asks && "bg-warn/10")}>
      <ListRow
        leading={<Icon aria-label={KIND_WORD[unit.kind]} className={asks ? "text-warn" : "text-ink-2"} />}
        title={unit.title}
        wrap={asks}
        description={<span className={cn(!asks && "block truncate", warn && !lost && "text-warn")}>{text}</span>}
        detail={!lost && <Helpers unit={unit} />}
        value={
          <span className={cn("flex items-center gap-1.5 text-meta font-medium", lost ? "text-muted-foreground" : stuck ? "text-warn" : STATE_TONE[unit.state])}>
            {!lost && <i aria-hidden="true" className={cn("block size-1.5 rounded-full", stuck ? "bg-warn" : STATE_DOT[unit.state])} />}
            {lost ? PAST_WORD[unit.state] : stuck ? "No steps" : STATE_WORD[unit.state]}
            {!lost && time && <span className={cn("font-mono text-caption font-normal", asks ? "text-ink-2" : "text-muted-foreground")}>{time}</span>}
          </span>
        }
        meta={!lost && unit.state === "working" && !stuck && unit.pulse && <Pulse counts={unit.pulse} />}
        onClick={() => setOpen(!open)}
        expanded={open}
      />
      {open && <Opened unit={unit} nowMs={nowMs} lost={lost} />}
    </div>
  );
}

interface RunningNowProps {
  units: OpenUnit[];
  computers: Computer[];
  nowMs: number;
  pill?: ReactNode;
}

export function RunningNow({ units, computers, nowMs, pill }: RunningNowProps) {
  const [all, setAll] = useState(false);
  const silent = computers.filter((c) => secondsBetween(c.heard_at, nowMs) > SILENT_AFTER_S);
  const isLost = (unit: OpenUnit) => silent.some((c) => c.name === unit.computer);
  const ranked = [...units].sort((a, b) => Number(isLost(a)) - Number(isLost(b)) || rank(a, nowMs) - rank(b, nowMs));
  const known = ranked.filter((u) => !isLost(u));
  const lost = ranked.filter(isLost);
  const asking = known.filter((u) => u.state === "needs_you");
  const working = known.filter((u) => u.state === "working");
  const turns = known.filter((u) => u.state === "your_turn");
  const shownTurns = all || turns.length <= YOUR_TURN_SHOWN + 1 ? turns : turns.slice(0, YOUR_TURN_SHOWN);
  const row = (unit: OpenUnit) => <Row key={`${unit.kind}:${unit.id}`} unit={unit} nowMs={nowMs} lost={isLost(unit)} />;
  const told = summary(known);
  const lostAsking = (computer: Computer) => lost.some((u) => u.computer === computer.name && u.state === "needs_you");
  const silence = (computer: Computer) => (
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
      <div className="flex min-h-8 items-center phone:min-h-11 justify-between gap-3">
        <div className="flex items-baseline gap-2">
          <SectionHead title="Running now" />
          {told && <span className={cn("text-meta", told.warn ? "font-medium text-warn" : "text-muted-foreground")}>{told.text}</span>}
        </div>
        {pill}
      </div>
      {units.length === 0 && silent.length === 0 && <p className="px-0.5 text-meta text-ink-2">No open sessions and no jobs running. {heard}</p>}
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

const OUTCOME = {
  done: { dot: "bg-ok", word: "Done", title: "text-ink" },
  failed: { dot: "bg-err", word: "Failed", title: "text-err" },
  timed_out: { dot: "bg-warn", word: "Timed out", title: "text-ink" },
  closed: { dot: "bg-muted-foreground", word: "Closed", title: "text-ink" },
} as const;

export function RecentNow({ rows, nowMs }: { rows: Closed[]; nowMs: number }) {
  if (rows.length === 0) return null;
  return (
    <Section title="Recent">
      <ListSection>
        {rows.map((row) => {
          const outcome = OUTCOME[row.outcome];
          return (
            <ListRow
              key={`${row.kind}:${row.id}`}
              leading={<span aria-hidden="true" className={cn("size-2 rounded-full", outcome.dot)} />}
              title={<span className={outcome.title}>{row.title}</span>}
              meta={`${outcome.word} ${ago(row.finished_at, nowMs)}`}
            />
          );
        })}
      </ListSection>
    </Section>
  );
}
