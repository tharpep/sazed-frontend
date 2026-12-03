import { cn } from "@/lib/utils";

import { CardFrame, CardHeader, Num } from "./card/frame";
import { githubLink, openLink } from "./card/links";
import { Callout, Pill, type Tone } from "./card/marks";
import { span } from "./card/units";
import { jobStatusLabel } from "./jobStatus";

interface JobWidgetProps {
  status: string;
  kind: string;
  job_id?: string | null;
  title?: string | null;
  pr_url?: string | null;
  ci_state?: string | null;
  question?: string | null;
  error?: string | null;
  recent_steps?: string[] | null;
  open_url?: string | null;
  elapsed_s?: number | null;
  tools?: number | null;
  pause_reason?: string | null;
}

type CellTone = Tone | "mut";

export interface LifeCell {
  label: string;
  state: "done" | "current" | "planned";
  tone: CellTone;
}

const KIND: Record<string, string> = { code_task: "Code task", code: "Code task", research: "Research", second_opinion: "Second opinion" };

const END: Record<string, [label: string, tone: CellTone]> = {
  succeeded: ["Done", "ok"],
  failed: ["Failed", "err"],
  timed_out: ["Timed out", "err"],
  cancelled: ["Cancelled", "mut"],
};

const STOP: Record<string, string> = { needs_input: "Question", paused: "Paused" };

// Sazed's PAUSING_STOPS; a rate_limit pause resumes on its own once the plan resets, the others wait for resume_job.
const PAUSE: Record<string, string> = {
  timed_out: "Paused at its time limit. resume_job continues it.",
  tool_cap: "Paused at its tool-call cap. resume_job continues it.",
  shutdown: "Paused when the worker restarted. resume_job continues it.",
  rate_limit: "Paused at a usage limit; it resumes on its own.",
};

const CURRENT: Record<string, [label: string, tone: CellTone]> = {
  needs_approval: ["Approve", "warn"],
  queued: ["Queued", "info"],
  running: ["Running", "info"],
  needs_input: ["Question", "warn"],
  paused: ["Paused", "warn"],
};

const CI: Record<string, [label: string, tone?: Tone]> = {
  success: ["CI passed", "ok"],
  failure: ["CI failed", "err"],
  fixing: ["CI fixing", "warn"],
  no_ci: ["no CI"],
  merged: ["merged", "ok"],
  closed: ["closed"],
};

const CELL_FILL: Record<CellTone, string> = {
  ok: "bg-card-ok-fill",
  info: "bg-card-info-fill",
  warn: "bg-card-warn-fill",
  err: "bg-[repeating-linear-gradient(135deg,var(--color-card-err-fill)_0_2px,transparent_2px_5px)]",
  mut: "bg-card-ink-3/55",
};

const kindLabel = (kind: string) => KIND[kind] ?? (kind.replace(/_/g, " ").replace(/^./, (c) => c.toUpperCase()) || "Job");

/** The job's lifecycle as track cells: Approve only for code tasks, a stop cell only while it waits, and the end it reached.
 * A cancelled job that never ran (ran false) leaves its earlier cells unmarked, since Sazed rejects a code task by cancelling it. */
export function lifecycle(status: string, kind: string, ran = true): LifeCell[] {
  const approves = kind === "code_task" || kind === "code" || status === "needs_approval";
  const [endLabel, endTone] = END[status] ?? ["Done", "ok"];
  const labels = [...(approves ? ["Approve"] : []), "Queued", "Running", ...(STOP[status] ? [STOP[status]] : []), endLabel];
  const [curLabel, curTone] = CURRENT[status] ?? (END[status] ? [endLabel, endTone] : [null, "mut" as CellTone]);
  const at = curLabel == null ? -1 : labels.indexOf(curLabel);
  const skipped = status === "cancelled" && !ran;
  return labels.map((label, i) => ({
    label,
    state: at < 0 || i > at || (skipped && i < at) ? "planned" : i === at ? "current" : "done",
    tone: i === at ? curTone : i < at && !skipped ? "ok" : "mut",
  }));
}

/** "Bash: pytest -q" as its tool and argument; a step with no tool name is all argument. */
export function splitStep(step: string): [tool: string | null, arg: string] {
  const at = step.indexOf(": ");
  return at > 0 && at <= 32 ? [step.slice(0, at), step.slice(at + 2)] : [null, step];
}

/** "sazed-worker#43" from a GitHub PR link, or "pull request" when it is another shape. */
export function prLabel(url: string): string {
  const m = /^https:\/\/github\.com\/[^/]+\/([^/]+)\/pull\/(\d+)/.exec(url);
  return m ? `${m[1]}#${m[2]}` : "pull request";
}

/** Run time for the header: a running job's so far, and for a question the run that stopped to ask. */
export function elapsedText(status: string, seconds: number | null | undefined): string | null {
  if (seconds == null) return null;
  return status === "needs_input" ? `ran ${span(seconds)}` : span(seconds);
}

/** Whether the job got as far as running: the gateway sends no started_at, so steps, tool calls or a PR are the evidence. */
export function jobRan(job: Pick<JobWidgetProps, "recent_steps" | "tools" | "pr_url">): boolean {
  return (job.recent_steps?.length ?? 0) > 0 || (job.tools ?? 0) > 0 || !!job.pr_url;
}

/** One worker job: where it is in its lifecycle, the question it waits on, its last step, PR and CI. */
export function JobWidget({
  status,
  kind,
  job_id,
  title,
  pr_url,
  ci_state,
  question,
  error,
  recent_steps,
  open_url,
  elapsed_s,
  tools,
  pause_reason,
}: JobWidgetProps) {
  const cells = lifecycle(status, kind, jobRan({ recent_steps, tools, pr_url }));
  const known = cells.some((c) => c.state === "current");
  const elapsed = elapsedText(status, elapsed_s);
  const last = recent_steps?.length ? splitStep(recent_steps[recent_steps.length - 1]) : null;
  const pr = pr_url ? githubLink(prLabel(pr_url), pr_url) : null;
  const [ciText, ciTone] = ci_state ? (CI[ci_state] ?? [`CI ${ci_state.replace(/_/g, " ")}`]) : [null];
  const link = open_url && job_id ? openLink("Open in console", open_url, "job", job_id) : null;
  const failed = status === "failed" || status === "timed_out";
  const toolsText = tools == null ? "" : `${tools.toLocaleString("en-US")} ${tools === 1 ? "tool" : "tools"}`;
  const heading = title || kindLabel(kind);

  return (
    <CardFrame>
      <CardHeader
        right={
          (elapsed || tools != null || (!known && status)) && (
            <>
              {!known && status && (
                <span className="max-w-24 truncate">
                  <Pill>{jobStatusLabel(status)}</Pill>
                </span>
              )}
              {elapsed && (
                <span data-elapsed title={elapsed} className="max-w-22 truncate">
                  <Num>{elapsed}</Num>
                </span>
              )}
              {elapsed && tools != null && <span>·</span>}
              {tools != null && (
                <span data-tools title={toolsText} className="max-w-26 truncate">
                  <Num>{toolsText}</Num>
                </span>
              )}
            </>
          )
        }
      >
        {kindLabel(kind)}
      </CardHeader>
      <div title={heading} className="mb-2 line-clamp-3 text-title font-medium [overflow-wrap:anywhere] text-card-ink">
        {heading}
      </div>

      <div data-track role="img" aria-label={`${jobStatusLabel(status)}: ${cells.map((c) => c.label).join(", ")}`} className="mb-2.5">
        <div className="mt-0.5 mb-1 grid h-1.5 auto-cols-fr grid-flow-col gap-[3px]">
          {cells.map((c) => (
            <i
              key={c.label}
              data-cell={c.label}
              data-state={c.state}
              data-tone={c.state === "planned" ? undefined : c.tone}
              className={cn("block rounded-[2px]", c.state === "planned" ? "bg-card-track" : CELL_FILL[c.tone])}
            />
          ))}
        </div>
        <div aria-hidden="true" className="grid auto-cols-fr grid-flow-col gap-[3px] text-caption">
          {cells.map((c) => (
            <span key={c.label} className={cn("min-w-0 truncate", c.state === "current" ? "font-medium text-card-ink" : "text-card-ink-3")}>
              {c.label}
            </span>
          ))}
        </div>
      </div>

      {status === "needs_input" && question && (
        <div data-question>
          <Callout sub="Answer in chat; Claude passes it on with continue_job.">{question}</Callout>
        </div>
      )}
      {failed && error && (
        <div data-error className="mb-2 line-clamp-3 text-caption [overflow-wrap:anywhere] text-card-err">
          {error}
        </div>
      )}
      {status === "paused" && pause_reason && (
        <div data-pause className="mb-2 text-caption text-card-warn">
          {PAUSE[pause_reason] ?? `Paused: ${pause_reason.replace(/_/g, " ")}.`}
        </div>
      )}

      {last && (
        <div data-last-step className="flex min-w-0 items-center gap-2 py-[3px]">
          {last[0] && <span className="flex-none rounded border border-card-line px-1 font-mono text-caption text-card-ink-3">{last[0]}</span>}
          <Num className="min-w-0 flex-1 truncate text-card-ink-3">{last[1]}</Num>
        </div>
      )}

      {(pr || ciText || link?.safe) && (
        <div className={cn("flex min-w-0 flex-wrap items-center gap-x-2.5 gap-y-1 py-1", last && "border-t border-card-line")}>
          {pr && (
            <span className="flex min-w-[min(100%,10rem)] flex-1 items-baseline gap-1">
              <span className="flex-none">PR</span>
              {pr.safe ? (
                <a href={pr.href} target="_blank" rel="noreferrer" title={pr.label} className="min-w-0 truncate text-meta text-card-info no-underline hover:underline">
                  {pr.label}
                </a>
              ) : (
                <span className="min-w-0 truncate text-card-ink-3">{pr.label}</span>
              )}
            </span>
          )}
          {ciText && (
            <span data-ci className={cn("flex-none", !pr && "flex-1")}>
              <Pill tone={ciTone}>{ciText}</Pill>
            </span>
          )}
          {link?.safe && (
            <a
              href={link.href}
              target="_blank"
              rel="noreferrer"
              className="relative flex-none text-meta text-card-info no-underline after:absolute after:-inset-x-2 after:-inset-y-3.5 after:content-[''] hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-card-info-fill"
            >
              Open in console
            </a>
          )}
        </div>
      )}
    </CardFrame>
  );
}
