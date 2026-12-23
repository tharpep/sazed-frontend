import type { ReactNode } from "react";

import type { JobDetail } from "@/api/jobs";
import { Facts } from "@/components/system";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { dollars, stateWord, type TaskState } from "@/features/plans/dispatchRun";
import { useNavStore } from "@/store/navStore";

type Job = Pick<JobDetail, "params" | "meta">;

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const record = (v: unknown) => (isRecord(v) ? v : {});
const str = (v: unknown) => (typeof v === "string" && v ? v : null);
const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : null);
const strList = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : []);
const asText = (v: unknown) => (typeof v === "string" ? v : JSON.stringify(v));
const micros = (n: number) => Math.round(n * 1e6);

const TASK_KEYS = new Set(["id", "goal", "done", "owns", "depends_on", "check", "profile"]);
const DEFAULT_PROFILE = "implement";

export type Check = { command: string } | { invalid: true } | null;

function checkOf(v: unknown): Check {
  if (v === undefined || v === null || v === "") return null;
  return typeof v === "string" ? { command: v } : { invalid: true };
}

function workstreamCheck(plan: Record<string, unknown>, config: Record<string, unknown>) {
  const fromPlan = checkOf(plan.check);
  if (fromPlan) return { ...fromPlan, from: "plan" as const };
  const fromConfig = checkOf(config.check);
  return fromConfig && { ...fromConfig, from: "config" as const };
}

function ownCheck(task: Record<string, unknown>, workstream: Check): Check {
  const own = checkOf(task.check);
  return own && "command" in own && workstream && "command" in workstream && own.command === workstream.command ? null : own;
}

export function readDispatchJob(job: Job) {
  const params = record(job.params);
  const meta = record(job.meta);
  const caps = record(params.task_caps);
  const states = record(meta.tasks);
  const plan = record(params.plan);
  const config = record(params.config);
  const capValues = Object.values(caps).map(num).filter((n): n is number => n !== null);
  const capsTotal = capValues.length ? micros(capValues.reduce((a, b) => a + b, 0)) / 1e6 : null;
  const budget = num(params.budget_usd);
  const check = workstreamCheck(plan, config);
  const tasks = (Array.isArray(plan.tasks) ? plan.tasks : []).filter(isRecord).map((t, i) => {
    const id = str(t.id) ?? `task ${i + 1}`;
    return {
      id,
      goal: str(t.goal),
      done: str(t.done),
      check: ownCheck(t, check),
      profile: str(t.profile) ?? DEFAULT_PROFILE,
      owns: strList(t.owns),
      depends_on: strList(t.depends_on),
      extra: Object.entries(t)
        .filter(([key]) => !TASK_KEYS.has(key))
        .map(([key, value]) => [key, asText(value)] as const),
      cap: num(caps[id]),
      state: str(states[id]),
    };
  });
  return {
    planId: str(params.plan_id) ?? str(plan.id),
    repo: str(params.repo),
    base: str(params.base),
    title: str(params.title),
    tasks,
    check,
    budget,
    capsTotal,
    overBudget: budget !== null && capsTotal !== null && micros(capsTotal) > micros(budget),
    timeout_s: num(params.timeout_s),
    parallel: num(params.parallel),
    hash: str(params.plan_hash)?.slice(0, 12) ?? null,
    spent: num(meta.cost_usd),
    regen: str(plan.regen),
    regenOutputs: strList(plan.regen_outputs),
    files: Object.entries(record(plan.interface_files)).map(([path, content]) => [path, asText(content)] as const),
    config: Object.keys(config).length ? JSON.stringify(config, null, 2) : null,
  };
}

export function fullPlan(job: Job): string | null {
  const { plan, config, body, board_card } = record(job.params);
  return plan === undefined ? null : JSON.stringify({ plan, config, body, board_card }, null, 2);
}

export function wallClock(secs: number): string {
  const parts: Array<[number, string]> = [
    [Math.floor(secs / 3600), "h"],
    [Math.floor((secs % 3600) / 60), "m"],
    [Math.round((secs % 60) * 1000) / 1000, "s"],
  ];
  const shown = parts.map(([n]) => n > 0);
  const first = shown.indexOf(true);
  if (first === -1) return "0s";
  return parts
    .slice(first, shown.lastIndexOf(true) + 1)
    .map(([n, unit]) => `${n}${unit}`)
    .join(" ");
}

const WRAP = "min-w-0 [overflow-wrap:anywhere]";
const PRE = cn(WRAP, "rounded-md border border-border bg-surface p-2 font-mono text-caption whitespace-pre-wrap text-ink");

function factRows(rows: ReadonlyArray<readonly [string, ReactNode]>): [string, ReactNode][] {
  return rows.map(([label, value]) => [label, <span className={WRAP}>{value}</span>]);
}

const mono = (text: string) => <span className="font-mono whitespace-pre-wrap">{text}</span>;

const INVALID_CHECK = <span className="text-destructive">invalid: not a command string</span>;
const checkText = (c: NonNullable<Check>) => ("command" in c ? mono(c.command) : INVALID_CHECK);

export function DispatchPreview({ job }: { job: Job }) {
  const d = readDispatchJob(job);
  const { planId } = d;
  const facts: Array<[string, ReactNode]> = [];
  if (d.repo) facts.push(["Repo", mono(d.base ? `${d.repo} onto ${d.base}` : d.repo)]);
  if (d.title) facts.push(["PR title", d.title]);
  if (d.budget !== null || d.capsTotal !== null)
    facts.push([
      "Budget",
      <>
        {d.budget !== null ? dollars(d.budget) : "not set"} · task caps {d.capsTotal !== null ? dollars(d.capsTotal) : "not set"}
        {d.overBudget && <span className="text-destructive"> · over budget</span>}
        {d.spent !== null && ` · ${dollars(d.spent)} spent`}
      </>,
    ]);
  if (d.timeout_s !== null) facts.push(["Wall clock", wallClock(d.timeout_s)]);
  facts.push([
    "Check",
    d.check ? (
      <>
        {checkText(d.check)}
        <span className="text-muted-foreground"> (from the {d.check.from}) · runs for every task, after its own check</span>
      </>
    ) : (
      "none for the plan"
    ),
  ]);
  if (d.parallel !== null) facts.push(["Parallel", d.parallel === 1 ? "one task at a time" : `${d.parallel} tasks at a time`]);
  if (d.hash) facts.push(["Plan hash", mono(d.hash)]);
  if (d.regen) facts.push(["Regen", mono(d.regen)]);
  if (d.regen || d.regenOutputs.length) facts.push(["Regen writes", mono(d.regenOutputs.join(", ") || "nothing")]);

  return (
    <section aria-label="Dispatch plan" className="flex min-w-0 flex-col gap-3 rounded-md border border-border px-3 py-2.5">
      <div className="flex flex-wrap items-center justify-between gap-x-3">
        <h3 className="text-body font-medium text-ink">Dispatch plan</h3>
        {planId && (
          <Button
            variant="link"
            size="sm"
            onClick={() => useNavStore.getState().openItem({ kind: "dispatch", id: planId })}
            className="px-0 phone:min-h-11"
          >
            Open the live view
          </Button>
        )}
      </div>
      {facts.length > 0 && <Facts rows={factRows(facts)} />}
      {d.tasks.length === 0 ? (
        <p className="text-caption text-muted-foreground">The job carries no tasks.</p>
      ) : (
        <ol aria-label="Tasks" className="flex flex-col divide-y divide-border border-t border-border">
          {d.tasks.map((t) => (
            <li key={t.id} className="flex min-w-0 flex-col gap-1 py-2 text-caption">
              <div className="flex flex-wrap items-baseline gap-x-2">
                <span className={cn(WRAP, "font-mono font-medium text-ink")}>{t.id}</span>
                <span className={cn(WRAP, "text-muted-foreground")}>{t.profile}</span>
                <span className="ml-auto text-muted-foreground">
                  {t.state && `${stateWord(t.state as TaskState)} · `}
                  {t.cap !== null ? `cap ${dollars(t.cap)}` : "no cap"}
                </span>
              </div>
              {t.goal && <p className={cn(WRAP, "whitespace-pre-wrap text-ink")}>{t.goal}</p>}
              <Facts
                rows={factRows([
                  ["Done when", t.done ? <span className="whitespace-pre-wrap">{t.done}</span> : "not stated"],
                  ["Own check", t.check ? checkText(t.check) : "none"],
                  ["Owns", mono(t.owns.join(", ") || "nothing")],
                  ["After", t.depends_on.join(", ") || "nothing"],
                  ...t.extra.map(([key, value]) => [key, mono(value)] as const),
                ])}
              />
            </li>
          ))}
        </ol>
      )}
      {d.files.length > 0 && (
        <div className="flex min-w-0 flex-col border-t border-border pt-2 text-caption">
          <h4 className="text-muted-foreground">Interface files</h4>
          {d.files.map(([path, content]) => (
            <details key={path} className="min-w-0">
              <summary className={cn(WRAP, "cursor-pointer py-1 font-mono text-ink phone:py-3.5")}>{path}</summary>
              <pre className={PRE}>{content}</pre>
            </details>
          ))}
        </div>
      )}
      {d.config && (
        <div className="flex min-w-0 flex-col gap-1 border-t border-border pt-2 text-caption">
          <h4 className="text-muted-foreground">Config</h4>
          <pre className={PRE}>{d.config}</pre>
        </div>
      )}
    </section>
  );
}
