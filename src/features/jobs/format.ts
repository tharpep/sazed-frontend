import type { JobDetail, JobEvent, JobKind, JobStatus, RunState } from "@/api/jobs";
import type { Tone } from "@/components/system";
import type { TrailState } from "@/features/steps/model";

export const KIND_LABEL: Record<JobKind, string> = {
  research: "Research",
  second_opinion: "Second opinion",
  code_task: "Code task",
  dispatch: "Dispatch plan",
};

/** Run-state words for job and dispatch screens alike. */
export const STATUS_LABEL: Record<RunState, string> = {
  queued: "Queued",
  needs_approval: "Needs approval",
  needs_input: "Needs your answer",
  running: "Running",
  succeeded: "Done",
  failed: "Failed",
  cancelled: "Cancelled",
  timed_out: "Timed out",
  paused: "Paused",
  skipped: "Skipped",
};

export const PAUSE_REASON: Record<string, string> = {
  timed_out: "it hit its time limit",
  tool_cap: "it hit its tool-call cap",
  shutdown: "the worker restarted",
};

/** Same color rule as the rest of the console: only problems (and approvals) get color. */
export function runTone(state: RunState): Tone {
  if (state === "failed" || state === "timed_out") return "err";
  if (state === "needs_approval" || state === "needs_input" || state === "paused") return "warn";
  return "neutral";
}

const JOB_TONE_TEXT: Partial<Record<Tone, string>> = { err: "text-destructive", warn: "text-warn" };

export function statusTone(status: JobStatus): string {
  return JOB_TONE_TEXT[runTone(status)] ?? "text-muted-foreground";
}

const PANEL_STATUS: Partial<Record<JobStatus, { word: string; tone: string }>> = {
  running: { word: "Working", tone: "text-primary" },
  needs_input: { word: "Needs you", tone: "text-warn" },
  succeeded: { word: "Done", tone: "text-ink" },
};

export function panelStatus(status: JobStatus): { word: string; tone: string } {
  return PANEL_STATUS[status] ?? { word: STATUS_LABEL[status], tone: statusTone(status) };
}

const TRAIL_STATE: Partial<Record<JobStatus, TrailState>> = {
  running: "working",
  needs_input: "asks",
  succeeded: "done",
  failed: "failed",
  timed_out: "failed",
};

export const trailState = (status: JobStatus): TrailState => TRAIL_STATE[status] ?? "still";

const LONG_ERROR = 200;

export function wentWrong(job: Pick<JobDetail, "status" | "error" | "result">): { said: string; whole?: string } {
  const error = job.error?.trim();
  if (!error) return { said: job.status === "timed_out" ? "It ran out of time." : "It stopped without saying why." };
  const cap = /^stopped at the (\d+)-tool-call cap$/.exec(error);
  if (cap) return { said: `It used all ${cap[1]} of its steps${job.result ? "" : " before it wrote an answer"}.` };
  if (error === "hit the job timeout") return { said: "It ran out of time." };
  if (error === "worker stopped reporting") return { said: "The worker stopped reporting." };
  const [first] = error.split("\n");
  if (first === error && error.length <= LONG_ERROR) return { said: error };
  return { said: first.length > LONG_ERROR ? `${first.slice(0, LONG_ERROR)}…` : first, whole: error };
}

const ASK_LINE = 2000;
const MARKS = "*`_ \t\r";

function bare(line: string): string {
  let from = 0;
  let to = line.length;
  while (from < to && MARKS.includes(line[from])) from++;
  while (to > from && MARKS.includes(line[to - 1])) to--;
  return line.slice(from, to);
}

/** The answer without its closing question, which the sheet shows above it. */
export function withoutAsk(result: string, shown?: string | null, choices: string[] = []): string {
  const lines = result.split("\n");
  const found: Record<string, string | undefined> = {};
  let end = lines.length;
  for (let i = lines.length - 1; i >= 0; i--) {
    const line = bare(lines[i]);
    if (line === "") continue;
    const [, word, rest] = (line.length <= ASK_LINE && /^(NEEDS_INPUT|CHOICES):(.*)$/.exec(line)) || [];
    if (!word || found[word] !== undefined) break;
    found[word] = rest.replace(/^\*\*/, "").trim();
    end = i;
  }
  const { NEEDS_INPUT: asked, CHOICES: offered } = found;
  if (asked === undefined) return result.trim();
  const kept = lines.slice(0, end).join("\n").trimEnd();
  const fenced = lines.slice(end).some((line) => line.trim() === "```");
  return [
    fenced ? kept.replace(/\n?```\w*$/, "") : kept,
    asked && asked === shown?.trim() ? "" : `It asked: ${asked}`,
    offered && choices.length === 0 ? `It offered: ${offered}` : "",
  ]
    .filter(Boolean)
    .join("\n\n")
    .trim();
}

export function rawJson(result: string): string | null {
  const bare = result.trim().replace(/^```(?:json)?\s*\n([\s\S]*?)\n\s*```$/i, "$1").trim();
  if (!/^[[{]/.test(bare)) return null;
  try {
    return JSON.stringify(JSON.parse(bare), null, 2);
  } catch {
    return null;
  }
}

export function requesterLabel(requestedBy: string): string {
  if (requestedBy.startsWith("session:")) return "from chat";
  if (requestedBy === "console") return "from console";
  if (requestedBy === "mcp") return "from MCP";
  if (requestedBy.startsWith("automation")) return "from automation";
  return `from ${requestedBy}`;
}

/** "1m 45s" between two timestamps (or until now). */
export function duration(start: string | null, end: string | null): string {
  if (!start) return "";
  const secs = Math.max(0, Math.round(((end ? Date.parse(end) : Date.now()) - Date.parse(start)) / 1000));
  if (secs < 60) return `${secs}s`;
  return `${Math.floor(secs / 60)}m ${secs % 60}s`;
}

export interface Step {
  label: string;
  detail: string;
}

/** Paths relative to the job's checkout ("/home/worker/jobs/<id>/repo/app/x.py" -> "app/x.py"). */
function repoPath(p: string): string {
  const i = p.indexOf("/repo/");
  return i >= 0 ? p.slice(i + 6) : p;
}

const CLAUDE_TOOL_LABEL: Record<string, string> = {
  Read: "Read",
  Grep: "Searched",
  Glob: "Listed",
  Bash: "Ran",
  Edit: "Edited",
  Write: "Wrote",
  WebSearch: "Searched",
  WebFetch: "Read",
};

/** Readable steps from the agent's stream: what it searched, read, ran or changed. */
export function stepsFromEvents(events: JobEvent[] | undefined): Step[] {
  const steps: Step[] = [];
  for (const { event } of events ?? []) {
    // Claude Code: assistant messages carry tool_use blocks.
    if (event.type === "assistant") {
      const content = ((event.message as { content?: unknown[] } | undefined)?.content ?? []) as {
        type?: string;
        name?: string;
        input?: Record<string, unknown>;
      }[];
      for (const block of content) {
        if (block.type !== "tool_use") continue;
        const input = block.input ?? {};
        const str = (k: string) => (typeof input[k] === "string" ? (input[k] as string) : "");
        const detail =
          repoPath(str("file_path")) || str("pattern") || str("command") || str("query") || str("url");
        steps.push({ label: CLAUDE_TOOL_LABEL[block.name ?? ""] ?? block.name ?? "Tool", detail });
      }
      continue;
    }
    const step = event.step_update as
      | { step_type?: string; state?: string; tool_name?: string; tool_info?: { parameters?: Record<string, unknown> } }
      | undefined;
    if (!step || step.step_type !== "tool" || step.state !== "DONE") continue;
    const params = step.tool_info?.parameters ?? {};
    const pick = (...keys: string[]) => {
      for (const k of keys) if (typeof params[k] === "string") return params[k] as string;
      return "";
    };
    if (step.tool_name === "search_web") steps.push({ label: "Searched", detail: pick("query", "Query") });
    else if (step.tool_name === "read_url_content") steps.push({ label: "Read", detail: pick("Url", "url", "URL") });
    else steps.push({ label: step.tool_name ?? "Tool", detail: "" });
  }
  return steps;
}
