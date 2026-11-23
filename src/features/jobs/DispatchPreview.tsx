import type { ReactNode } from "react";

import type { JobDetail } from "@/api/jobs";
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

function effectiveCheck(checks: Record<"task" | "plan" | "config", unknown>) {
  for (const from of ["task", "plan", "config"] as const) {
    const command = str(checks[from]);
    if (command) return { command, from };
  }
  return null;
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
  const tasks = (Array.isArray(plan.tasks) ? plan.tasks : []).filter(isRecord).map((t, i) => {
    const id = str(t.id) ?? `task ${i + 1}`;
    return {
      id,
      goal: str(t.goal),
      done: str(t.done),
      check: effectiveCheck({ task: t.check, plan: plan.check, config: config.check }),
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

export function hoursMinutes(secs: number): string {
  if (secs < 60) return `${secs}s`;
  const mins = Math.round(secs / 60);
  return [mins >= 60 && `${Math.floor(mins / 60)}h`, mins % 60 && `${mins % 60}m`].filter(Boolean).join(" ");
}

const WRAP = "min-w-0 [overflow-wrap:anywhere]";
const PRE = cn(WRAP, "rounded-md border border-border bg-surface p-2 font-mono text-xs whitespace-pre-wrap text-ink");

function Facts({ rows }: { rows: ReadonlyArray<readonly [string, ReactNode]> }) {
  return (
    <dl className="grid grid-cols-[5.5rem_minmax(0,1fr)] gap-x-2.5 gap-y-1 text-xs">
      {rows.map(([label, value]) => (
        <div key={label} className="contents">
          <dt className={cn(WRAP, "text-muted")}>{label}</dt>
          <dd className={cn(WRAP, "text-ink")}>{value}</dd>
        </div>
      ))}
    </dl>
  );
}

const mono = (text: string) => <span className="font-mono whitespace-pre-wrap">{text}</span>;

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
  if (d.timeout_s !== null) facts.push(["Wall clock", hoursMinutes(d.timeout_s)]);
  if (d.parallel !== null) facts.push(["Parallel", d.parallel === 1 ? "one task at a time" : `${d.parallel} tasks at a time`]);
  if (d.hash) facts.push(["Plan hash", mono(d.hash)]);
  if (d.regen) facts.push(["Regen", mono(d.regen)]);
  if (d.regen || d.regenOutputs.length) facts.push(["Regen writes", mono(d.regenOutputs.join(", ") || "nothing")]);

  return (
    <section aria-label="Dispatch plan" className="flex min-w-0 flex-col gap-3 rounded-md border border-border px-3 py-2.5">
      <div className="flex flex-wrap items-center justify-between gap-x-3">
        <h3 className="text-sm font-medium text-ink">Dispatch plan</h3>
        {planId && (
          <button
            type="button"
            onClick={() => useNavStore.getState().openItem({ kind: "dispatch", id: planId })}
            className="text-xs text-primary hover:underline max-sm:min-h-11"
          >
            Open the live view
          </button>
        )}
      </div>
      {facts.length > 0 && <Facts rows={facts} />}
      {d.tasks.length === 0 ? (
        <p className="text-xs text-muted">The job carries no tasks.</p>
      ) : (
        <ol aria-label="Tasks" className="flex flex-col divide-y divide-border border-t border-border">
          {d.tasks.map((t) => (
            <li key={t.id} className="flex min-w-0 flex-col gap-1 py-2 text-xs">
              <div className="flex flex-wrap items-baseline gap-x-2">
                <span className={cn(WRAP, "font-mono font-medium text-ink")}>{t.id}</span>
                <span className={cn(WRAP, "text-muted")}>{t.profile}</span>
                <span className="ml-auto text-muted">
                  {t.state && `${stateWord(t.state as TaskState)} · `}
                  {t.cap !== null ? `cap ${dollars(t.cap)}` : "no cap"}
                </span>
              </div>
              {t.goal && <p className={cn(WRAP, "whitespace-pre-wrap text-ink")}>{t.goal}</p>}
              <Facts
                rows={[
                  ["Done when", t.done ? <span className="whitespace-pre-wrap">{t.done}</span> : "not stated"],
                  [
                    "Check",
                    t.check ? (
                      <>
                        {mono(t.check.command)}
                        {t.check.from !== "task" && <span className="text-muted"> (from the {t.check.from})</span>}
                      </>
                    ) : (
                      "none"
                    ),
                  ],
                  ["Owns", mono(t.owns.join(", ") || "nothing")],
                  ["After", t.depends_on.join(", ") || "nothing"],
                  ...t.extra.map(([key, value]) => [key, mono(value)] as const),
                ]}
              />
            </li>
          ))}
        </ol>
      )}
      {d.files.length > 0 && (
        <div className="flex min-w-0 flex-col border-t border-border pt-2 text-xs">
          <h4 className="text-muted">Interface files</h4>
          {d.files.map(([path, content]) => (
            <details key={path} className="min-w-0">
              <summary className={cn(WRAP, "cursor-pointer py-1 font-mono text-ink max-sm:py-3.5")}>{path}</summary>
              <pre className={PRE}>{content}</pre>
            </details>
          ))}
        </div>
      )}
      {d.config && (
        <div className="flex min-w-0 flex-col gap-1 border-t border-border pt-2 text-xs">
          <h4 className="text-muted">Config</h4>
          <pre className={PRE}>{d.config}</pre>
        </div>
      )}
    </section>
  );
}
