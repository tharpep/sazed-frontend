import type { Automation, AutomationDetail, AutomationRun, RunStatus } from "@/api/automations";

export type DataSet = "real" | "worst" | "empty" | "error" | "loading";

const HOUR = 3_600_000;
const at = (hours: number) => new Date(Date.now() + hours * HOUR).toISOString();
const NY = "America/New_York";
const quiet = { pushover: null, journal: null, skip_if_nothing: false };

type Seed = Pick<Automation, "id" | "name" | "action"> & {
  cron: string;
  enabled?: boolean;
  next: number | null;
  last?: RunStatus | null;
  ago?: number;
  outputs?: Automation["outputs"];
  zone?: string;
  by?: Automation["created_by"];
};

function make(s: Seed): Automation {
  return {
    id: s.id,
    name: s.name,
    description: "",
    enabled: s.enabled ?? true,
    trigger: { type: "cron", cron: s.cron, timezone: s.zone ?? NY },
    action: s.action,
    outputs: s.outputs ?? quiet,
    created_by: s.by ?? "console",
    next_run_at: s.next === null ? null : at(s.next),
    last_run_at: s.ago ? at(-s.ago) : null,
    upcoming: s.next === null ? [] : [at(s.next), at(s.next + 24), at(s.next + 48)],
    last_status: s.last ?? null,
  };
}

const prompt = (text: string) => ({ type: "sazed_prompt" as const, prompt: text });
const push = { pushover: {}, journal: null, skip_if_nothing: false };

const REAL: Automation[] = [
  make({ id: "brief", name: "Morning brief", cron: "0 8 * * 1-5", next: 9, last: "success", ago: 15, outputs: push,
    action: prompt("Check my calendar, tasks due today and unread email. Give me a two-sentence brief, most urgent thing first.") }),
  make({ id: "deps", name: "Dependency check on the console", cron: "0 21 * * 0", next: 70, last: "needs_approval", ago: 4,
    action: { type: "job", kind: "code_task", input: "Update minor versions and run the tests.", repo: "example/console", mode: "change" } }),
  make({ id: "backup", name: "Backup freshness", cron: "30 6 * * *", next: 7.5, last: "error", ago: 16.5, outputs: { ...push, skip_if_nothing: true },
    action: { type: "gateway_call", method: "GET", path: "/homelab/storage" } }),
  make({ id: "scout", name: "Homelab scout", cron: "0 12 * * 2,4", next: 38, last: "success", ago: 10, by: "sazed",
    action: { type: "agent", name: "scout", params: { max_ideas: 3 } } }),
  make({ id: "news", name: "Hacker News on local models", cron: "0 18 * * *", next: 19, last: "skipped", ago: 5, by: "claude",
    outputs: { ...push, skip_if_nothing: true }, action: prompt("Look for new Hacker News posts about local models. Send the two best.") }),
  make({ id: "journal", name: "Weekly review", cron: "0 17 * * 5", next: 90, last: "success", ago: 78,
    outputs: { pushover: null, journal: { category: "personal" }, skip_if_nothing: false }, action: prompt("Summarize my week from the journal and the board.") }),
  make({ id: "rent", name: "Rent reminder", cron: "0 9 1 * *", enabled: false, next: null, last: "missed", ago: 560, outputs: push,
    action: prompt("Remind me that rent is due.") }),
];

const WORST: Automation[] = [
  make({ id: "long", name: "Every weekday before standup, compare yesterday's merged pull requests with the board and list the cards that nobody closed", cron: "15 7 * * 1-5",
    next: 9, last: "needs_approval", ago: 15, outputs: { pushover: {}, journal: { category: "career" }, skip_if_nothing: true }, zone: "America/Argentina/ComodRivadavia",
    action: prompt("Compare yesterday's merged pull requests with the board. ".repeat(12)) }),
  make({ id: "x", name: "X", cron: "*/5 * * * *", next: 0.05, last: "running", ago: 0.01, action: prompt("Ping.") }),
  make({ id: "odd", name: "Wiederverschließbarkeitsprüfungsautomatisierungsbenachrichtigung", cron: "0,20,40 9-17/2 1-7,15-21 */3 1-5", next: 200, last: "error", ago: 1,
    action: { type: "gateway_call", method: "POST", path: "/homelab/containers/overnight-maintenance-window/snapshots/verify-and-report" } }),
  make({ id: "never", name: "Never ran", cron: "0 0 29 2 *", next: 28000, last: null, action: prompt("Leap day.") }),
  ...Array.from({ length: 36 }, (_, i) =>
    make({ id: `n${i}`, name: `Nightly sync ${i + 1}`, cron: `${i} 2 * * *`, next: 3 + i / 60, last: i % 9 === 4 ? "error" : "success", ago: 21, enabled: i % 7 !== 3,
      action: prompt("Sync.") })
  ),
];

function run(id: string, status: RunStatus, ago: number, more: Partial<AutomationRun> = {}): AutomationRun {
  return { id, status, triggered_by: "schedule", started_at: at(-ago), finished_at: status === "running" ? null : at(-ago + 0.02),
    output: null, error: null, session_id: null, delivered: [], ...more };
}

const LONG_OUTPUT =
  "Two things need you today.\n\n1. The design review moved to 10:30, and it overlaps the dentist.\n2. The lease reply is due by 5 PM.\n\nNothing else is due. Three emails arrived overnight, all newsletters.";

function runsFor(a: Automation): AutomationRun[] {
  if (!a.last_status) return [];
  const first = a.last_run_at ? (Date.now() - Date.parse(a.last_run_at)) / HOUR : 1;
  const latest: Partial<AutomationRun> =
    a.last_status === "error"
      ? { error: "The gateway answered 502: storage pool list timed out after 30 s", session_id: "s-err" }
      : a.last_status === "needs_approval"
        ? { output: "Opened a change that updates 4 packages. It waits for your approval.", session_id: "s-ask" }
        : a.last_status === "running"
          ? {}
          : { output: LONG_OUTPUT, session_id: "s-ok", delivered: a.outputs.pushover ? ["pushover"] : [] };
  const steps: AutomationRun["steps"] =
    a.action.type === "agent"
      ? [
          { name: "gather", kind: "code", status: "ok", duration_ms: 1200 },
          { name: "research", kind: "model", status: "ok", duration_ms: 184000 },
          { name: "second opinion", kind: "model", status: "error", detail: "no answer in 300 s" },
          { name: "file ideas", kind: "output", status: "ok" },
        ]
      : undefined;
  return [
    run("r1", a.last_status, first, { ...latest, steps }),
    run("r2", "success", first + 24, { output: "Nothing urgent. One meeting at 2 PM.", delivered: ["pushover"], session_id: "s2" }),
    run("r3", "success", first + 47, { triggered_by: "manual", output: LONG_OUTPUT, session_id: "s3" }),
    run("r4", "skipped", first + 72),
    run("r5", "missed", first + 96),
  ];
}

export function listFor(set: DataSet): Automation[] {
  return set === "worst" ? WORST : set === "empty" ? [] : REAL;
}

export function detailFor(set: DataSet, id: string): AutomationDetail | undefined {
  const a = listFor(set).find((x) => x.id === id);
  return a && { ...a, runs: runsFor(a) };
}
