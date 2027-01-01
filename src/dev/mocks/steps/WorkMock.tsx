import { useEffect, useState } from "react";
import { AnimatePresence, LayoutGroup, motion, useReducedMotion } from "motion/react";
import { useSearchParams } from "react-router-dom";

import { HubFrame } from "@/components/shell/HubFrame";
import { Button } from "@/components/ui/button";
import { Fold, ListRow, ListSection, SectionHead } from "@/components/system";
import { cn } from "@/lib/utils";
import { Pulse } from "@/features/live/RunningNow";
import { TrailLine } from "@/features/steps/Trail";
import { useNavStore } from "@/store/navStore";

import { LIST_MOVES, LIST_NEXT, makeStep, NOW, SETS, workFor, type DataSet, type Work } from "./data";
import { between, nowWords, span, type Run } from "./run";
import { RunPanel } from "./RunPanel";

const STEP_EVERY_MS = 1600;
const START_AFTER_MS = 1200;

const DOT = { working: "bg-primary", asks: "bg-warn", still: "bg-primary", stuck: "border-[1.5px] border-warn", done: "bg-ok", failed: "bg-err" } as const;
const SAYS = { working: "text-ink-2", asks: "text-warn", still: "text-ink-2", stuck: "text-warn", done: "text-ink-2", failed: "text-err" } as const;

function RunRow({ run, nowMs, open, onOpen }: { run: Run; nowMs: number; open: boolean; onOpen: () => void }) {
  const over = run.state === "done" || run.state === "failed";
  const time = over ? `${span(between(run.endedAt ?? run.startedAt, nowMs))} ago` : span(between(run.startedAt, nowMs));
  const at = run.plan?.filter((p) => p.from !== null).length;
  const says = run.state === "stuck" ? `No new step for ${span(between(run.steps[run.steps.length - 1]?.at ?? run.startedAt, nowMs))}` : nowWords(run);
  const shown = !over && (run.steps.length > 0 || !!run.plan);
  return (
    <Button
      variant="ghost"
      onClick={onOpen}
      aria-expanded={open}
      className={cn(
        "grid h-auto min-h-14 w-full shrink grid-cols-[10px_minmax(0,1fr)_auto] items-baseline gap-x-2.5 gap-y-0.5 rounded-none px-3 py-2.5 text-left font-normal whitespace-normal text-ink focus-visible:-outline-offset-2 desk:px-4",
        run.state === "asks" && "bg-warn/10 hover:bg-warn/15"
      )}
    >
      <i aria-hidden="true" className={cn("size-2 rounded-full", DOT[run.state])} />
      <span className="line-clamp-2 text-body font-medium">{run.title}</span>
      <span className={cn("flex items-center gap-2 self-center text-caption tabular-nums", run.state === "asks" ? "text-ink-2" : "text-muted-foreground")}>
        {run.state === "working" && run.pulse && <Pulse counts={run.pulse} />}
        {time}
      </span>
      <span className={cn("col-span-2 col-start-2 line-clamp-2 text-meta", SAYS[run.state])}>
        {run.plan && !over && run.state !== "asks" && <span className="font-mono text-caption text-muted-foreground tabular-nums">{`${at}/${run.plan.length} `}</span>}
        {says}
      </span>
      {shown && <TrailLine run={run} className="col-span-2 col-start-2 mt-1.5" />}
    </Button>
  );
}

const SLIDE = { duration: 0.45, ease: [0.16, 1, 0.3, 1] } as const;

interface RowsProps {
  runs: Run[];
  nowMs: number;
  openId: string | null;
  onOpen: (id: string) => void;
}

function Rows({ runs, nowMs, openId, onOpen }: RowsProps) {
  const still = useReducedMotion();
  return (
    <AnimatePresence initial={false} mode="popLayout">
      {runs.map((run) => (
        <motion.div key={run.id} layout={!still} layoutId={still ? undefined : `run-${run.id}`} transition={SLIDE} className="border-b border-line bg-surface last:border-b-0">
          <RunRow run={run} nowMs={nowMs} open={run.id === openId} onOpen={() => onOpen(run.id)} />
        </motion.div>
      ))}
    </AnimatePresence>
  );
}

const PARTS: Record<string, string[]> = { Recipes: ["The list", "Importer", "Shopping"], "Photo archive": ["Disks", "Albums"], Questions: [] };

function ProjectFrame({ name, ...rows }: RowsProps & { name: string }) {
  const asks = rows.runs.filter((r) => r.state === "asks").length;
  const edge = asks ? "border-warn" : rows.runs.every((r) => r.state === "stuck") ? "border-line" : "border-primary";
  return (
    <motion.section layout="position" transition={SLIDE} aria-label={name} className="flex min-w-0 flex-col gap-2.5 rounded-[14px] border-[1.5px] border-ink-2 bg-bg p-3">
      <div className="flex items-baseline justify-between gap-2 px-1">
        <h3 className="text-title font-semibold">{name}</h3>
        {asks > 0 && <span className="text-meta text-ink-2">{asks === 1 ? "1 waits" : `${asks} wait`}</span>}
      </div>
      {rows.runs.length > 0 && (
        <div className={cn("overflow-hidden rounded-[10px] border", edge)}>
          <Rows {...rows} />
        </div>
      )}
      {(PARTS[name] ?? []).length > 0 && (
        <div className="flex flex-wrap gap-2 *:grow *:basis-[110px]">
          {PARTS[name].map((part) => (
            <span key={part} className="rounded-[10px] border border-line px-2.5 py-2 text-meta text-ink-2">
              {part}
            </span>
          ))}
        </div>
      )}
    </motion.section>
  );
}

function Finished(rows: RowsProps) {
  if (rows.runs.length === 0) return null;
  return (
    <section aria-label="Finished lately" className="flex min-w-0 flex-col gap-2">
      <SectionHead title="Finished lately" count={rows.runs.length} />
      <div className="overflow-hidden rounded-[10px] border border-line bg-surface">
        <Rows {...rows} />
      </div>
    </section>
  );
}

const countOf = (work: Work, state: Run["state"]) => work.running.filter((r) => r.state === state).length;

function waiting(work: Work): string | null {
  const asks = countOf(work, "asks");
  return asks ? `${asks} ${asks === 1 ? "waits" : "wait"} for you` : null;
}

function moving(work: Work): string {
  const busy = countOf(work, "working");
  const quiet = countOf(work, "stuck");
  return [busy && `${busy} working`, quiet && `${quiet} gone quiet`].filter(Boolean).join(", ") || "Nothing is running";
}

function NowView({ work, ...rest }: { work: Work } & Omit<RowsProps, "runs">) {
  const [names] = useState(() => [...new Set([...work.running.map((r) => r.project), ...(work.running.length ? Object.keys(PARTS) : [])])]);
  const shown = names.filter((n) => work.running.some((r) => r.project === n) || PARTS[n]?.length);
  return (
    <>
      <header className="flex items-baseline gap-2.5">
        <h2 className="text-heading font-semibold tracking-tight">{waiting(work) ?? "Nothing waits for you"}</h2>
        <p className="text-body text-ink-2">{moving(work)}</p>
      </header>
      <div className="@container flex flex-col gap-5">
        <div className="grid items-start gap-3 @min-[720px]:grid-cols-2 @min-[720px]:gap-4">
          {shown.map((name) => (
            <ProjectFrame key={name} name={name} runs={work.running.filter((r) => r.project === name)} {...rest} />
          ))}
        </div>
        <div className="grid @min-[720px]:grid-cols-2 @min-[720px]:gap-4">
          <Finished runs={work.recent} {...rest} />
        </div>
      </div>
    </>
  );
}

const STAYS_S = 30 * 60;

function HomeView({ work, nowMs, ...rest }: { work: Work } & Omit<RowsProps, "runs">) {
  const fresh = work.recent.filter((r) => r.endedAt && between(r.endedAt, nowMs) < STAYS_S);
  const asking = work.running.filter((r) => r.state === "asks");
  const others = [...work.running.filter((r) => r.state !== "asks"), ...fresh];
  return (
    <div className="@container flex flex-col gap-5">
      <h2 className="hidden text-title font-medium desk:block">Friday 1 January</h2>
      <div className="grid items-start gap-4 @min-[720px]:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <ListSection>
          <ListRow flush wrap title="Send the form" description="Due today" />
          <ListRow flush wrap title="Dentist" description="Tomorrow at 10:30" />
          <ListRow flush wrap title="4 changes went live" description="In the last 24 hours" />
        </ListSection>
        <div className="flex min-w-0 flex-col gap-3">
          {asking.length > 0 && (
            <div className="overflow-hidden rounded-lg border border-warn">
              <Rows runs={asking} nowMs={nowMs} {...rest} />
            </div>
          )}
          <Fold title="Running" summary={moving(work)} defaultOpen>
            <div className="-mx-3 -my-2 md:-mx-4">
              {others.length > 0 ? <Rows runs={others} nowMs={nowMs} {...rest} /> : <p className="px-4 py-3 text-meta text-ink-2">Nothing is running.</p>}
            </div>
          </Fold>
        </div>
      </div>
    </div>
  );
}

function advance(work: Work, tick: number, nowMs: number): Work {
  const run = work.running.find((r) => r.id === "list");
  if (!run?.plan) return work;
  const rest = work.running.filter((r) => r !== run);
  const at = new Date(nowMs).toISOString();
  const steps = run.steps.map((s) => (s.mark === "now" ? { ...s, mark: "done" as const } : s));
  if (tick >= LIST_NEXT.length) return { running: rest, recent: [{ ...run, steps, state: "done", endedAt: at, helpers: undefined }, ...work.recent] };
  const starts = LIST_MOVES[tick];
  const plan = run.plan.map((p, i) => (i === starts ? { ...p, from: steps.length } : p));
  const next = { ...run, plan, steps: [...steps, makeStep(LIST_NEXT[tick], steps.length, nowMs)] };
  return { ...work, running: work.running.map((r) => (r === run ? next : r)) };
}

function Skeleton() {
  return (
    <div role="status" aria-label="Loading" className="flex flex-col gap-2">
      <div className="h-5 w-24 rounded bg-raised" />
      <div className="h-44 rounded-[10px] border border-line bg-surface" />
    </div>
  );
}

function Stage({ set, at, play, home }: { set: DataSet; at: string | null; play: boolean; home: boolean }) {
  const [work, setWork] = useState(() => workFor(set));
  const [nowMs, setNowMs] = useState(NOW);
  const [openId, setOpenId] = useState<string | null>(at);

  useEffect(() => {
    if (!play) return;
    let tick = 0;
    let clock = NOW;
    let timer = setTimeout(function go() {
      clock += STEP_EVERY_MS;
      const now = clock;
      const n = tick++;
      setNowMs(now);
      setWork((w) => w && advance(w, n, now));
      if (n < LIST_NEXT.length) timer = setTimeout(go, STEP_EVERY_MS);
    }, START_AFTER_MS);
    return () => clearTimeout(timer);
  }, [play]);

  const run = work ? ([...work.running, ...work.recent].find((r) => r.id === openId) ?? null) : null;
  const toggle = (id: string) => setOpenId((was) => (was === id ? null : id));
  const change = (id: string, to: Partial<Run>) => setWork((w) => w && { ...w, running: w.running.map((r) => (r.id === id ? { ...r, ...to } : r)) });

  const go = (from: Run, said?: string) => {
    const fresh = !said;
    const next: Run = {
      ...from,
      state: "working",
      asks: undefined,
      said,
      endedAt: null,
      startedAt: fresh ? new Date(nowMs).toISOString() : from.startedAt,
      steps: fresh ? [] : [...from.steps, makeStep(["Bash", "rsync"], from.steps.length, nowMs)],
    };
    setWork((w) => w && { running: w.running.some((r) => r.id === from.id) ? w.running.map((r) => (r.id === from.id ? next : r)) : [...w.running, next], recent: w.recent.filter((r) => r.id !== from.id) });
  };

  return (
    <HubFrame>
      <div className="min-h-0 flex-1 overflow-y-auto">
        <div className="mx-auto flex w-full max-w-[1080px] flex-col gap-5 px-4 pt-4 phone:pb-[calc(1.5rem+var(--view-strip-space,0px)+var(--capture-space,0px))] desk:px-7 desk:pb-6">
          {work ? (
            <LayoutGroup>
              {home ? <HomeView work={work} nowMs={nowMs} openId={openId} onOpen={toggle} /> : <NowView work={work} nowMs={nowMs} openId={openId} onOpen={toggle} />}
            </LayoutGroup>
          ) : (
            <Skeleton />
          )}
        </div>
      </div>
      <RunPanel
        run={run}
        nowMs={nowMs}
        onClose={() => setOpenId(null)}
        onSay={(said) => run && go(run, said)}
        onAgain={() => run && go(run)}
        onRetry={() => run && change(run.id, { stepsFailed: false, steps: workFor("real")?.running.find((r) => r.id === run.id)?.steps ?? [] })}
      />
    </HubFrame>
  );
}

export function WorkMock({ home = false }: { home?: boolean }) {
  const [search] = useSearchParams();
  const set = SETS.find((s) => s === search.get("data")) ?? "real";
  const at = search.get("open");
  const play = search.has("play");
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const { view } = useNavStore.getState();
    useNavStore.setState({ hub: home ? "home" : "work", view: { ...view, work: "now" }, open: {}, read: {}, sheet: {}, panel: null });
    setReady(true);
  }, [home]);
  return ready ? <Stage key={`${set}:${at}:${play}`} set={set} at={at} play={play} home={home} /> : null;
}
