import { cn } from "@/lib/utils";

import { CardAnswer, CardFrame, CardHeader, MoreLine, Num } from "./card/frame";
import { StepSquare, TONE_TEXT, type StepMark, type Tone } from "./card/marks";
import { secondsSince, span } from "./card/units";
import { jobStatusLabel } from "./jobStatus";

interface JobRow {
  job_id: string;
  status: string;
  title?: string | null;
  kind?: string | null;
  created_at?: string | null;
}

const ROWS = 5;
const SHORT: Record<string, string> = { needs_input: "Question", needs_approval: "Approve", timed_out: "Timed out" };
const STRIP = 20;
const WAITING = new Set(["needs_approval", "needs_input", "paused"]);
const ACTIVE = new Set(["running", "queued"]);
const FAILED = new Set(["failed", "timed_out"]);

const KIND: Record<string, [glyph: string, name: string]> = {
  research: ["R", "research"],
  second_opinion: ["2", "second opinion"],
  code: ["C", "code task"],
};

const kindOf = (kind?: string | null): [string, string] => KIND[kind ?? ""] ?? [(kind?.[0] ?? "?").toUpperCase(), kind ?? "job"];

function markOf(status: string): StepMark {
  if (status === "succeeded") return "done";
  if (FAILED.has(status)) return "blocked";
  if (WAITING.has(status)) return "asking";
  if (ACTIVE.has(status)) return "flight";
  return "other";
}

const STRIP_FILL: Record<StepMark, string> = {
  done: "bg-card-ok-fill",
  blocked: "bg-card-err-fill",
  asking: "bg-card-warn-fill",
  flight: "bg-card-info-fill",
  landing: "bg-card-ok-fill",
  planned: "bg-card-track",
  dropped: "bg-card-track",
  other: "bg-card-ink-3/55",
};

/** The answer line: what needs him, then what failed, then what runs, else all succeeded. */
export function jobsAnswer(jobs: readonly JobRow[]): { text: string; tail: string | undefined; tone: Tone | null } {
  const n = (test: (s: string) => boolean) => jobs.filter((j) => test(j.status)).length;
  const waiting = n((s) => WAITING.has(s));
  const failed = n((s) => FAILED.has(s));
  const active = n((s) => ACTIVE.has(s));
  const succeeded = n((s) => s === "succeeded");
  const latest = secondsSince(jobs[0]?.created_at);
  const age = latest != null ? `latest ${span(latest)} ago` : null;
  if (!jobs.length) return { text: "No jobs yet", tail: undefined, tone: null };
  if (succeeded === jobs.length) return { text: `All ${jobs.length} succeeded`, tail: age ?? undefined, tone: null };
  const clauses: [number, string, Tone | null][] = [
    [waiting, `${waiting} waiting on you`, "warn"],
    [failed, `${failed} failed`, "err"],
    [active, `${active} running`, null],
  ].filter(([count]) => (count as number) > 0) as [number, string, Tone | null][];
  if (!clauses.length) return { text: `${succeeded} of ${jobs.length} succeeded`, tail: age ?? undefined, tone: null };
  const [[, text, tone], ...rest] = clauses;
  const tail = [...rest.map(([, t]) => t), succeeded > 0 && `${succeeded} succeeded`, age].filter(Boolean).join(" · ");
  return { text, tail: tail || undefined, tone };
}

/** What the worker did lately: an answer, one cell per job oldest to newest, the newest five with kind and age. */
export function JobsWidget({ jobs }: { jobs: JobRow[] }) {
  const answer = jobsAnswer(jobs);
  const strip = jobs.slice(0, STRIP).reverse();
  const shown = jobs.slice(0, ROWS);
  const kinds = [...new Map(shown.map((j) => kindOf(j.kind)).map(([g, name]) => [g, name])).entries()];
  const more = jobs.length - shown.length;

  return (
    <CardFrame>
      <CardHeader right={jobs.length ? `last ${jobs.length}` : undefined}>Jobs</CardHeader>
      <CardAnswer className={answer.tone ? TONE_TEXT[answer.tone] : undefined} tail={answer.tail}>
        {answer.text}
      </CardAnswer>

      {strip.length > 0 && (
        <div className="mb-2 grid h-2 auto-cols-fr grid-flow-col gap-[3px]">
          {strip.map((j) => (
            <i key={j.job_id} title={`${j.title ?? "Untitled job"}: ${jobStatusLabel(j.status)}`} className={cn("block rounded-[2px]", STRIP_FILL[markOf(j.status)])} />
          ))}
        </div>
      )}

      {shown.map((job, i) => {
        const [glyph, name] = kindOf(job.kind);
        const age = secondsSince(job.created_at);
        return (
          <div key={job.job_id} className={cn("flex min-w-0 items-center gap-2.5 py-1", i > 0 && "border-t border-card-line")}>
            <StepSquare mark={markOf(job.status)} label={glyph} title={`${name}: ${jobStatusLabel(job.status)}`} />
            <span className="min-w-0 flex-1 truncate">{job.title ?? "Untitled job"}</span>
            {job.status !== "succeeded" && <span className={cn("flex-none text-caption", toneClass(job.status))}>{SHORT[job.status] ?? jobStatusLabel(job.status)}</span>}
            {age != null && <Num className="flex-none text-card-ink-3">{span(age)}</Num>}
          </div>
        );
      })}
      {shown.length > 0 && (
        <MoreLine>
          {[kinds.map(([g, name]) => `${g} ${name}`).join(" · "), more > 0 && `+${more} more`].filter(Boolean).join(" · ")}
        </MoreLine>
      )}
    </CardFrame>
  );
}

function toneClass(status: string): string {
  if (FAILED.has(status)) return TONE_TEXT.err;
  if (WAITING.has(status)) return TONE_TEXT.warn;
  return ACTIVE.has(status) ? TONE_TEXT.info : "text-card-ink-3";
}
