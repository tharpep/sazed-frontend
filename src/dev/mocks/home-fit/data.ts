import type { Workstream, WorkstreamStatus } from "@/api/projects";
import type { Today } from "@/features/home/summary";

export type Group = "need" | "run" | "ready" | "done";

export interface Item {
  id: string;
  group: Group;
  project: string;
  title: string;
  state: string;
  line: string;
  meta: string;
  brief: string;
  act: string;
  body: string[];
  facts: [string, string][];
  actions: string[];
  quiet?: boolean;
}

const NEED_ACTIONS = ["Not now", "Deny"];

export const NEEDS: Item[] = [
  {
    id: "need-pr",
    group: "need",
    project: "One conversation",
    title: "One conversation, step 3: a pending confirmation belongs to the device that asked",
    state: "Ready to merge · reviewed",
    line: "Review approved, 6 of 6 checks pass. Merge it.",
    meta: "18m",
    brief: "Step 3 is reviewed and every check passes.",
    act: "Merge",
    body: [
      "The pull request ties each pending confirmation to the device that started it, so a Yes typed on the phone can no longer answer a question the desktop asked.",
      "The review approved it with one nit, which is fixed. All six checks passed on the last push.",
    ],
    facts: [
      ["Pull request", "sazed #412"],
      ["Review", "Approved, one nit fixed"],
      ["Checks", "6 of 6 passed"],
      ["Changed", "4 files, 186 lines"],
    ],
    actions: ["Merge", ...NEED_ACTIONS],
  },
  {
    id: "need-plan-notes",
    group: "need",
    project: "Notes app",
    title: "Approve the plan: Notes app, step 4: file captures into topics on the server, with a fallback when the model is slow",
    state: "Approve the plan",
    line: "Plan v3, section 2. Approving does not start it. Approve it.",
    meta: "1h",
    brief: "The plan to file captures on the server is ready.",
    act: "Approve",
    body: [
      "Captures are filed into topics by Sazed after they reach the vault. When the model takes longer than eight seconds, the note stays in the inbox and the sweep files it later.",
      "Approving marks the design right. It does not start any work.",
    ],
    facts: [
      ["Plan", "notes-app, v3, section 2"],
      ["Repos", "sazed, api-gateway"],
      ["Size", "3 cards, about 400 lines"],
    ],
    actions: ["Approve", ...NEED_ACTIONS],
  },
  {
    id: "need-plan-dispatch",
    group: "need",
    project: "Agent dispatch",
    title: "Approve the plan: Agent dispatch, step 2: give every dispatch task a heartbeat and reap the ones that stop reporting",
    state: "Approve the plan",
    line: "Plan v2, section 4. Approving does not start it. Approve it.",
    meta: "3h",
    brief: "The heartbeat and reaper plan for dispatch tasks waits on you.",
    act: "Approve",
    body: [
      "Each dispatch task sends a heartbeat every minute. A task silent for ten minutes is marked timed out and its worktree is cleaned.",
      "Approving marks the design right. It does not start any work.",
    ],
    facts: [
      ["Plan", "dispatch, v2, section 4"],
      ["Repos", "sazed, sazed-worker"],
      ["Size", "2 cards, about 250 lines"],
    ],
    actions: ["Approve", ...NEED_ACTIONS],
  },
  {
    id: "need-plan-console",
    group: "need",
    project: "Sazed console",
    title: "Approve the plan: Sazed console, step 6: rebuild Home so the phone's first screen holds what needs you without a scroll",
    state: "Approve the plan",
    line: "Plan v1, section 1. Approving does not start it. Approve it.",
    meta: "5h",
    brief: "The plan for a Home that fits one phone screen is ready.",
    act: "Approve",
    body: [
      "Home on the phone becomes one screen: what needs you, what is running, today, the last notes and the ask box, with four tabs below.",
      "Approving marks the design right. It does not start any work.",
    ],
    facts: [
      ["Plan", "console, v1, section 1"],
      ["Repos", "sazed-frontend"],
      ["Size", "4 cards, about 900 lines"],
    ],
    actions: ["Approve", ...NEED_ACTIONS],
  },
];

interface RunSeed {
  id: string;
  project: string;
  title: string;
  doing: string;
  host: string;
  heard: string;
  elapsed: string;
  kind: string;
  quiet?: boolean;
}

const RUN_SEEDS: RunSeed[] = [
  {
    id: "run-1",
    project: "Sazed console",
    title: "Home mockups that fit one screen",
    doing: "Writing the hybrid variant's sheet",
    host: "desktop",
    heard: "now",
    elapsed: "24m",
    kind: "Claude Code session",
  },
  {
    id: "run-2",
    project: "One conversation",
    title: "One conversation, step 4: hand a reply back to the asking device",
    doing: "Running the sessions tests",
    host: "laptop",
    heard: "1m ago",
    elapsed: "41m",
    kind: "Claude Code session",
  },
  {
    id: "run-3",
    project: "Agent dispatch",
    title: "Dispatch: heartbeats, task 3 of 5",
    doing: "Waiting on its review",
    host: "worker",
    heard: "12m ago",
    elapsed: "1h 08m",
    kind: "Dispatch task",
    quiet: true,
  },
  {
    id: "run-4",
    project: "Notes app",
    title: "Notes app, step 3: the capture queue survives a reload",
    doing: "Fixing a flaky capture queue test",
    host: "laptop",
    heard: "now",
    elapsed: "17m",
    kind: "Claude Code session",
  },
  {
    id: "run-5",
    project: "Sazed console",
    title: "Session 7c2e (no card)",
    doing: "Reading the gateway's vault routes",
    host: "desktop",
    heard: "3m ago",
    elapsed: "9m",
    kind: "Claude Code session",
  },
  {
    id: "run-6",
    project: "Research",
    title: "Research: phone home screens that summarise on one screen",
    doing: "Reading four sources, step 5 of 8",
    host: "worker",
    heard: "20s ago",
    elapsed: "6m",
    kind: "Research job",
  },
  {
    id: "run-7",
    project: "Homelab upkeep",
    title: "Change: shorten the morning brief to five lines",
    doing: "Opening the pull request",
    host: "worker",
    heard: "40s ago",
    elapsed: "12m",
    kind: "Change job",
  },
  {
    id: "run-8",
    project: "Knowledge base",
    title: "Review: knowledge base ingest chunking",
    doing: "Second opinion on the chunk size change",
    host: "worker",
    heard: "1m ago",
    elapsed: "4m",
    kind: "Review job",
  },
  {
    id: "run-9",
    project: "Notes app",
    title: "Dispatch: notes sorting, task 2 of 4",
    doing: "Writing the topic picker tests",
    host: "worker",
    heard: "2m ago",
    elapsed: "33m",
    kind: "Dispatch task",
  },
];

export const RUNNING: Item[] = RUN_SEEDS.map((r): Item => ({
  id: r.id,
  group: "run",
  project: r.project,
  title: r.title,
  state: r.quiet ? `Quiet for ${r.heard.replace(" ago", "")}` : "Running",
  line: `${r.doing} · ${r.host}`,
  meta: r.heard,
  brief: r.doing,
  act: "Open",
  body: [`${r.doing}.`, `A ${r.kind.toLowerCase()} on ${r.host}, started ${r.elapsed} ago.`],
  facts: [
    ["Kind", r.kind],
    ["Host", r.host],
    ["Last heard", r.heard],
    ["Running for", r.elapsed],
  ],
  actions: ["Steer", "Stop"],
  quiet: r.quiet,
}));

export const QUIET_RUN = RUNNING.find((r) => r.quiet)!;

export const READY: Item[] = [
  ["ready-1", "Finance app", "Finance app, step 2: money in for the month", "Approved plan, 2 cards"],
  ["ready-2", "Homelab upkeep", "Homelab upkeep: rotate the backup keys on a schedule", "Approved plan, 1 card"],
  ["ready-3", "Knowledge base", "Knowledge base: drop sources older than a year from search", "Approved plan, 1 card"],
].map(([id, project, title, line]): Item => ({
  id,
  group: "ready",
  project,
  title,
  state: "Ready to start",
  line,
  meta: "today",
  brief: line,
  act: "Start",
  body: [`${line}. Starting hands it to an orchestrator.`],
  facts: [["Project", project]],
  actions: ["Start", "Not now"],
}));

export const SHIPPED_TOTAL = 157;
export const SHIPPED_DAYS = 14;

export const SHIPPED: Item[] = [
  ["Sazed console", "Board: a stage picked by hand holds for the session", "sazed-frontend #388", "11:42"],
  ["One conversation", "One conversation, step 2: one session per device", "sazed #409", "10:15"],
  ["Notes app", "Notes: pinned lists show what is left on them", "sazed-frontend #385", "09:03"],
  ["Agent dispatch", "Dispatch: Plan Live follows a job's own status", "sazed-frontend #381", "08:20"],
  ["Homelab upkeep", "Homelab: storage card counts never-imported downloads", "api-gateway #233", "Yesterday"],
  ["Knowledge base", "Knowledge base: search shows the matched passage", "knowledge-base #97", "Yesterday"],
  ["Sazed console", "Activity: pause holds new rows", "sazed-frontend #377", "Yesterday"],
  ["Notes app", "Notes: merge keeps each note's date", "sazed-frontend #374", "Tue"],
  ["Agent dispatch", "Dispatch: a cleaned task reads as cancelled", "sazed #401", "Tue"],
  ["One conversation", "One conversation, step 1: name the asking device", "sazed #398", "Mon"],
].map(([project, title, pr, when], i): Item => ({
  id: `done-${i + 1}`,
  group: "done",
  project,
  title,
  state: "Shipped",
  line: `${project} · ${pr}`,
  meta: when,
  brief: title,
  act: "Open PR",
  body: [`Merged as ${pr}.`],
  facts: [
    ["Pull request", pr],
    ["Merged", when],
  ],
  actions: ["Open PR"],
}));

export const TODAY: Today = {
  entries: [
    { when: "Due", timed: false, text: "Renew the domain" },
    { when: "Due", timed: false, text: "Send the March invoice" },
  ],
  note: "Nothing on the calendar.",
};

export const TASKS_DUE = TODAY.entries!.length;

export interface MockNote {
  id: string;
  title: string;
  topic: string;
  age: string;
}

export const NOTES: MockNote[] = [
  { id: "note-1", title: "Ideas for the display's night face", topic: "Display", age: "2h" },
  { id: "note-2", title: "Groceries for the weekend", topic: "Lists", age: "5h" },
  { id: "note-3", title: "Reading: phone dashboards that fit one screen", topic: "Research", age: "Yesterday" },
];

function track(project: string, statuses: WorkstreamStatus[]): Workstream[] {
  return statuses.map((status, i) => ({
    id: `${project}-${i + 1}`,
    title: `Step ${i + 1}`,
    summary: "",
    position: i + 1,
    state: status === "done" ? "done" : status === "dropped" ? "dropped" : "open",
    status,
    depends_on: [],
    progress: { done: status === "in_flight" ? 2 : 0, in_flight: 0, needs_me: 0, next: 0, total: 5 },
    bar: { done: 0, in_flight: 0, needs_me: 0, next: 0 },
  }));
}

export interface MockProject {
  id: string;
  title: string;
  step: string;
  steps: Workstream[];
  currentId: string;
}

function project(id: string, title: string, step: string, statuses: WorkstreamStatus[]): MockProject {
  const steps = track(id, statuses);
  const current = steps.find((s) => s.status === "needs_me" || s.status === "in_flight") ?? steps[0];
  return { id, title, step, steps, currentId: current.id };
}

export const PROJECTS: MockProject[] = [
  project("console", "Sazed console", "Step 6: Home fits one screen", ["done", "done", "done", "done", "done", "needs_me", "next", "planned"]),
  project("conversation", "One conversation", "Step 3: confirmations per device", ["done", "done", "needs_me", "in_flight", "planned"]),
  project("dispatch", "Agent dispatch", "Step 2: heartbeats", ["done", "needs_me", "next", "planned", "planned", "planned"]),
  project("notes", "Notes app", "Step 4: file on the server", ["done", "done", "in_flight", "needs_me", "planned"]),
  project("homelab", "Homelab upkeep", "Step 5: backups", ["done", "done", "done", "done", "in_flight", "planned", "planned"]),
];

export const STEPS_DONE = PROJECTS.reduce((n, p) => n + p.steps.filter((s) => s.status === "done").length, 0);
export const STEPS_TOTAL = PROJECTS.reduce((n, p) => n + p.steps.length, 0);

export const ALL_ITEMS: Item[] = [...NEEDS, ...RUNNING, ...READY, ...SHIPPED];

export type SinceKind = "asks" | "failed" | "shipped" | "waiting";

export interface Since {
  id: string;
  kind: SinceKind;
  label: string;
  title: string;
  line: string;
  where: string;
  body: string[];
  facts: [string, string][];
  answers?: string[];
}

export const LAST_LOOKED = "5h ago";

export const SINCE: Since[] = [
  {
    id: "since-asks",
    kind: "asks",
    label: "Asks you",
    title: QUIET_RUN.title,
    line: "Reap after 10 minutes or 15?",
    where: "Open the session",
    body: [
      "The heartbeat task is paused on one question. The plan says ten minutes, but two of last week's review tasks ran silent for twelve and finished.",
      "It stays paused until someone answers. No session is open on it.",
    ],
    facts: [
      ["Kind", "Dispatch task"],
      ["Host", "worker"],
      ["Paused for", "12m"],
    ],
    answers: ["10 minutes", "15 minutes"],
  },
  {
    id: "since-failed",
    kind: "failed",
    label: "Failed",
    title: "Research: backup tools that verify a restore",
    line: "The model name was rejected.",
    where: "Open the job",
    body: ["The research job stopped at its first call because the worker's model name is no longer accepted."],
    facts: [
      ["Kind", "Research job"],
      ["Failed", "2h ago"],
      ["Ran for", "4s"],
    ],
  },
  {
    id: "since-shipped",
    kind: "shipped",
    label: "Shipped",
    title: "4 pull requests merged",
    line: "Since 08:20, across four projects.",
    where: "Open Shipped",
    body: SHIPPED.slice(0, 4).map((s) => `${s.title}. ${s.body[0]}`),
    facts: [["Merged", "4"]],
  },
  {
    id: "since-waiting",
    kind: "waiting",
    label: "Waiting",
    title: `1 pull request and ${NEEDS.length - 1} plans`,
    line: "Each waits in the session that wrote it.",
    where: "Open the list",
    body: [
      "One reviewed pull request and three plans wait on your word. You give it in the session that wrote them, or on the pull request.",
      ...NEEDS.map((n) => `${n.project}: ${n.state}.`),
    ],
    facts: [["Oldest", `${NEEDS[NEEDS.length - 1].meta} ago`]],
  },
];
