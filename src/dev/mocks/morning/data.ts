import type { Approval } from "@/api/approvals";
import type { ActivitySummary } from "@/api/activity";
import type { CommandSummary, DoneJob, NeedsCard, WorkingJob } from "@/api/command";
import type { CalendarEvent, Task } from "@/api/display";
import type { Service } from "@/api/homelab";
import type { JobSummary } from "@/api/jobs";
import type { Note } from "@/api/notes";
import type { Project, ProjectCard, WorkstreamStatus } from "@/api/projects";
import type { Session } from "@/api/sessions";

export const DATA_SETS = ["real", "worst", "empty", "error", "loading", "broken"] as const;
export type DataSet = (typeof DATA_SETS)[number];

export interface PlannedDayNote {
  event_id: string;
  leave_by: string | null;
  text: string | null;
}

export function at(dayOffset: number, clock: string): string {
  const d = new Date();
  const [h, m] = clock.split(":").map(Number);
  d.setDate(d.getDate() + dayOffset);
  d.setHours(h, m, 0, 0);
  return d.toISOString();
}

export const lastLooked = () => new Date(at(-1, "21:30"));

function card(id: string, title: string, over: Partial<ProjectCard> = {}): ProjectCard {
  return {
    id: `item:${id}`,
    kind: "item",
    source: "backlog",
    title,
    stage: "next",
    next: "Plan to approve",
    updated_at: at(-1, "18:00"),
    done_at: null,
    repo: null,
    item_type: "planned",
    effort: "M",
    impact: null,
    rank: null,
    workstream_id: null,
    actions: [],
    job_id: null,
    job_status: null,
    ci_state: null,
    fix_count: 0,
    pr_number: null,
    pr_url: null,
    pr_draft: false,
    plan_id: null,
    plan_section: null,
    plan_version: null,
    tier: "active",
    ready: false,
    ...over,
  };
}

const shipped = (id: string, title: string, clock: string, repo: string | null = null) =>
  card(id, title, { stage: "done", next: "Done", done_at: at(0, clock), repo });

const RANKED = [
  card("wake", "Wake the PC over Wi-Fi, and keep its screen dark while it sleeps", { rank: 1 }),
  card("snip", "Save a page or a screen snip to Notes with one key", { rank: 2, next: "Checks failing" }),
  card("return", "Bring this back: notes and cards that return on a date", { rank: 3 }),
  card("running", "Running now says working, waiting on you or closed", { rank: 4 }),
  card("steps", "One way to show steps in chat, Home and jobs", { rank: 5 }),
  card("three", "Three lines for every project: landed, half done, next", { rank: 6 }),
];

const SHIPPED = [
  shipped("why", "A blocked card says why, in its own words", "06:20", "sazed"),
  shipped("mean", "Notes search finds notes by meaning", "02:10", "sazed-frontend"),
  shipped("chat", "Chat searches your notes by meaning too", "01:55", "sazed"),
  shipped("link", "A note opens from a console link", "01:30", "sazed-frontend"),
];

const failedJob = (id: string, title: string, clock: string, status: DoneJob["status"] = "failed"): DoneJob => ({
  job_id: id,
  title,
  status,
  repo: null,
  finished_at: at(0, clock),
});

const RUNNING: WorkingJob = {
  kind: "job",
  job_id: "j-compare",
  title: "Compare three ways to search notes",
  status: "running",
  agent: "claude",
  model: "claude-sonnet",
  profile: "researcher",
  repo: null,
  steps: ["Reading the second page of results"],
  tools: 14,
  elapsed_s: 412,
  timeout_s: 3600,
  actions: [],
};

function session(id: string, over: Partial<Session>): Session {
  return {
    session_id: id,
    host: "pc",
    cwd: null,
    repo: "sazed",
    branch: null,
    started_at: at(0, "06:50"),
    last_heard_at: at(0, "07:38"),
    ended_at: null,
    state: "running",
    status: "running",
    doing: "Running the tests",
    doing_source: "hook",
    doing_at: at(0, "07:38"),
    question: null,
    link: { status: "none", card_id: null, candidates: [] },
    card: null,
    project: null,
    pr: null,
    ...over,
  };
}

const SESSION = session("s-memory", {
  card: { id: "item:memory", title: "List saved facts that are no longer true", stage: "doing", next: "Being built" },
});

function asking(id: string, title: string, question: string): NeedsCard {
  return {
    ...card(id, title, { stage: "needs_me", next: "Waiting for your answer", job_id: `j-${id}`, job_status: "needs_input" }),
    kind: "job",
    pr_url: null,
    question,
    actions: [{ id: "answer", label: "Answer", takes_text: true }],
  };
}

const merge = (id: string, title: string): NeedsCard => ({
  ...card(id, title, { stage: "needs_me", next: "Ready to merge" }),
  kind: "item",
  pr_url: null,
  question: null,
  actions: [],
});

const MERGES = [
  merge("m-lists", "Keep a full read of the tool lists"),
  merge("m-secret", "Check changed files for secrets before they are sent"),
  merge("m-shell", "Start the helper with its guard on"),
];

const QUESTION = asking(
  "scout",
  "Tidy the old project folders",
  "Archive “Reading list” (3 March) and keep “Reading list 2” (12 November)?"
);

function service(id: string, name: string, up: boolean, since: string, detail: string | null = null): Service {
  return {
    id,
    name,
    group: "sazed",
    container: null,
    lifecycle: "active",
    description: "",
    open_url: null,
    icon: null,
    depends_on: [],
    repo: null,
    private: false,
    live: { up, detail, latency_ms: up ? 20 : null, checked_at: at(0, "07:39"), container_status: null },
    state: { since, maintenance_until: null, in_maintenance: false, muted: false, notes: null },
  };
}

const WELL = [
  service("sazed", "Sazed", true, at(-9, "10:00")),
  service("knowledge-base", "Knowledge base", true, at(-9, "10:00")),
  service("automations", "Automations", true, at(-9, "10:00")),
];
const KB_DOWN = service("knowledge-base", "Knowledge base", false, at(0, "05:10"), "Search by meaning does not work until it is back.");

const task = (id: string, title: string, due: string, notes: string | null = null): Task => ({
  id,
  title,
  status: "needsAction",
  due,
  notes,
  list_name: "My tasks",
});

const NO_BAR = { done: 0, in_flight: 0, needs_me: 0, next: 0 };

type StepSpec = [title: string, status: WorkstreamStatus, done: number, total: number];

function project(slug: string, title: string, rank: number, specs: StepSpec[]): Project {
  const workstreams = specs.map(([stepTitle, status, done, total], i) => ({
    id: `${slug}-${i + 1}`,
    title: stepTitle,
    summary: "",
    position: i + 1,
    state: status === "done" ? ("done" as const) : ("open" as const),
    status,
    depends_on: [],
    progress: { ...NO_BAR, done, total },
    bar: { ...NO_BAR, done },
  }));
  const current = workstreams.find((w) => w.state === "open") ?? null;
  const total = (key: "done" | "total") => workstreams.reduce((sum, w) => sum + w.progress[key], 0);
  return {
    id: slug,
    slug,
    title,
    summary: "",
    state: "active",
    rank,
    repos: [],
    plan: null,
    latest_update: null,
    latest_update_at: null,
    updated_at: at(-1, "18:00"),
    headline: "",
    progress: { ...NO_BAR, done: total("done"), total: total("total") },
    bar: { ...NO_BAR, done: total("done") },
    steps_done: workstreams.filter((w) => w.state === "done").length,
    steps_total: workstreams.length,
    current: current && { id: current.id, title: current.title, status: current.status },
    workstreams,
    tier: "active",
  };
}

const PROJECTS = [
  project("board", "The board", 1, [
    ["Cards stay true", "done", 8, 8],
    ["Plans on the board", "done", 6, 6],
    ["Stage columns", "in_flight", 5, 9],
    ["Maps", "next", 1, 6],
    ["Weekly review", "planned", 0, 4],
  ]),
  project("chat", "Sazed chat", 2, [
    ["One long conversation", "done", 7, 7],
    ["Reach what Claude can", "in_flight", 2, 8],
    ["Wake word", "next", 0, 3],
    ["Better memory", "blocked", 0, 5],
  ]),
  project("notes", "Notes", 3, [
    ["Capture anywhere", "done", 5, 5],
    ["Search by meaning", "done", 4, 4],
    ["Notes that return", "needs_me", 1, 4],
    ["Links between notes", "planned", 0, 3],
  ]),
  project("console", "The console", 4, [
    ["Phone first", "done", 9, 9],
    ["Home in the morning", "in_flight", 3, 5],
    ["Live on every page", "planned", 0, 6],
  ]),
];

const event = (id: string, title: string, start: string, end: string, over: Partial<CalendarEvent> = {}): CalendarEvent => ({
  id,
  title,
  start,
  end,
  all_day: false,
  location: null,
  ...over,
});

const note = (path: string, title: string, time: string): Note => ({
  path,
  folder: "inbox",
  title,
  time,
  source: null,
  excerpt: "",
  match: null,
  topic: null,
  filed: null,
  pinned: false,
  list: null,
});

const NOTES = [
  note("inbox/plus-button.md", "A plus button on every page", at(-1, "22:40")),
  note("inbox/pocket-notebook.md", "A pocket notebook with no structure", at(-1, "22:15")),
  note("inbox/shelf.md", "Shelf for the desk, sizes", at(-1, "17:05")),
];

export interface Fixture {
  command: CommandSummary;
  cards: ProjectCard[];
  tasks: Task[];
  events: CalendarEvent[];
  dayNotes: PlannedDayNote[];
  services: Service[];
  held: Approval[];
  confirmations: number;
  notes: Note[];
  projects: Project[];
}

function command(over: Partial<CommandSummary> = {}): CommandSummary {
  return {
    needs: [],
    working: [],
    done: { succeeded: 0, failed: 0, latest: [], window_hours: 24 },
    sessions: [],
    plans_to_approve: [],
    ready_to_start: 0,
    ...over,
  };
}

const real = (): Fixture => ({
  command: command({
    needs: MERGES,
    working: [RUNNING],
    sessions: [SESSION],
    plans_to_approve: RANKED.filter((c) => c.next === "Plan to approve"),
    done: { succeeded: 3, failed: 1, latest: [failedJob("j-ideas", "Look for new ideas overnight", "03:12")], window_hours: 24 },
  }),
  cards: [...RANKED, ...SHIPPED],
  tasks: [task("t-domain", "Renew the domain name", at(0, "00:00"), "Check the card on file, then pay for one year.")],
  events: [event("e-hair", "Haircut", at(0, "14:00"), at(0, "14:45"), { location: "In town" })],
  dayNotes: [{ event_id: "e-hair", leave_by: at(0, "13:35"), text: "Bring the photo you saved." }],
  services: WELL,
  held: [],
  confirmations: 0,
  notes: NOTES,
  projects: PROJECTS,
});

const LONG =
  "Move every saved search, its results and the notes that point to them into one place, keep the old links working, and show which ones have not been opened since the summer";

const STALE = [
  card("stale-1", "Show a plan beside its card", { stage: "doing", next: "Being built", workstream_id: "board-3" }),
  card("stale-2", "Drag a card to another column", { stage: "doing", next: "Being built", workstream_id: "board-3" }),
  card("stale-3", "Send a file from chat", { stage: "doing", next: "Being built", workstream_id: "chat-2" }),
];

const worst = (): Fixture => {
  const base = real();
  return {
    ...base,
    command: {
      ...base.command,
      needs: [
        asking("w1", LONG, `${LONG}. Should the old links keep working for a month, or stop today?`),
        QUESTION,
        ...MERGES,
      ],
      sessions: [
        SESSION,
        session("s-ask", {
          card: { id: "item:names", title: "Rename the long pages", stage: "doing", next: "Being built" },
          question: { text: "Which name should the page have: Maps or Plans?", agent_id: null, asked_at: at(0, "07:10") },
        }),
      ],
      working: [
        RUNNING,
        { ...RUNNING, job_id: "j-long", title: LONG, steps: [`Opening the notes that point to them. ${LONG}`], elapsed_s: 5_460 },
      ],
      session_health: {
        silent_after_s: 1800,
        idle_silent_after_s: 7200,
        last_heard_at: at(0, "07:38"),
        stale_card_ids: STALE.map((c) => c.id),
      },
      done: {
        succeeded: 9,
        failed: 6,
        latest: Array.from({ length: 6 }, (_, i) =>
          failedJob(`w-f${i}`, i ? `Nightly check number ${i}` : LONG, `0${i + 1}:15`, i % 2 ? "timed_out" : "failed")
        ),
        window_hours: 24,
      },
    },
    cards: [
      card("w-long", LONG, { rank: 1, next: "Checks failing" }),
      ...RANKED.map((c) => ({ ...c, rank: c.rank! + 1 })),
      ...STALE,
      ...Array.from({ length: 21 }, (_, i) => shipped(`w-s${i}`, i ? `Finished change number ${i}` : LONG, `0${(i % 6) + 1}:30`)),
    ],
    tasks: [
      task("t-late", LONG, at(-3, "00:00"), LONG),
      task("t-domain", "Renew the domain name", at(0, "00:00"), "Check the card on file, then pay for one year."),
      task("t-parcel", "Send the parcel back", at(0, "00:00")),
    ],
    events: [
      event("e-long", "Planning talk with the people from the reading group about the winter programme", at(0, "09:00"), at(0, "10:30")),
      ...base.events,
      event("e-call", "Phone call with the bike shop", at(0, "16:30"), at(0, "16:45")),
      event("e-books", "Library books due back", at(0, "00:00"), at(1, "00:00"), { all_day: true }),
    ],
    dayNotes: [
      { event_id: "e-long", leave_by: at(0, "08:20"), text: "Read the two pages they sent, print the list of books and bring the key for the side door." },
      ...base.dayNotes,
    ],
    services: [
      KB_DOWN,
      service("automations", "Automations", false, at(0, "05:12"), "Nothing runs on its schedule until it is back."),
      service("sazed-worker", "Sazed worker", false, at(-1, "23:50"), "Jobs wait until it is back."),
    ],
    projects: [
      ...PROJECTS,
      project("searches", LONG, 5, [[LONG, "in_flight", 1, 24], ...Array.from({ length: 13 }, (_, i): StepSpec => [`Part ${i + 2}`, "planned", 0, 2])]),
      project("shelf", "The shelf page", 6, [["Collect the links", "done", 3, 3]]),
    ],
    held: [
      {
        id: "h-mail",
        kind: "tool",
        title: "Send an email to the bike shop",
        created_at: at(0, "06:05"),
        expires_at: null,
        tool: "send_email",
        actor: "Sazed",
        reason: "It says you will pick the bike up on Friday at 10:00.",
      },
    ],
  };
};

const empty = (): Fixture => ({
  command: command(),
  cards: [],
  tasks: [],
  events: [],
  dayNotes: [],
  services: WELL,
  held: [],
  confirmations: 0,
  notes: [],
  projects: [],
});

const broken = (): Fixture => {
  const base = real();
  return {
    ...base,
    services: [KB_DOWN, ...WELL.filter((s) => s.id !== KB_DOWN.id)],
    command: { ...base.command, needs: [QUESTION, ...MERGES] },
  };
};

const FIXTURES: Record<DataSet, () => Fixture> = { real, worst, empty, broken, error: real, loading: real };

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

const FAILING_PATH = {
  calendar: "/calendar/today",
  tasks: "/tasks/lists",
  services: "/homelab/services",
  approvals: "/approvals",
  board: "/board",
  command: "/board/command",
  notes: "/vault/notes",
  projects: "/board/projects",
};

export const FAILS = ["calendar", "tasks", "services", "approvals", "board", "command", "notes", "projects", "refresh", "send"] as const;
export type Fail = (typeof FAILS)[number] | null;

const FAIL_REASONS = ["It could not reach the search service.", "It ran out of time after 30 minutes."];

const jobErrors = (f: Fixture): Pick<JobSummary, "id" | "error">[] =>
  f.command.done.latest.map((job) => ({ id: job.job_id, error: FAIL_REASONS[job.status === "timed_out" ? 1 : 0] }));

const activity = (f: Fixture): Pick<ActivitySummary, "now"> => ({
  now: {
    jobs_running: f.command.working.length,
    jobs_queued: 0,
    jobs_waiting: 0,
    runs_running: 0,
    approvals_pending: 0,
    confirmations_pending: f.confirmations,
    held_pending: f.held.length,
  },
});

export function createAnswers(set: DataSet, fail: Fail) {
  const f = FIXTURES[set]();
  const startedAt = performance.now();
  return async (url: URL, init?: RequestInit): Promise<Response> => {
    const path = url.pathname.replace(/^\/(api|gw)(?=\/)/, "").replace(/\/$/, "");
    if (set === "loading") return new Promise(() => {});
    if (set === "error") return json({ detail: "not answering" }, 503);
    if (fail === "refresh" && performance.now() - startedAt > 3000) return json({ detail: "not answering" }, 503);
    if (init?.method === "POST") {
      await new Promise((done) => setTimeout(done, 500));
      if (fail === "send") return json({ detail: "not answering" }, 503);
      const target = decodeURIComponent(path.split("/")[2]);
      f.command.needs = f.command.needs.filter((n) => n.id !== target);
      f.held = f.held.filter((h) => h.id !== target);
      return json({ status: "ok" });
    }
    if (fail && fail in FAILING_PATH && path === FAILING_PATH[fail as keyof typeof FAILING_PATH]) {
      return json({ detail: "not answering" }, 503);
    }
    const answers: Record<string, unknown> = {
      "/board/command": f.command,
      "/jobs": { jobs: jobErrors(f) },
      "/board": { stages: [], counts: {}, cards: f.cards },
      "/board/projects": { projects: f.projects },
      "/calendar/today": { events: f.events, count: f.events.length },
      "/tasks/lists": { lists: [{ id: "my", title: "My tasks" }], count: 1 },
      "/tasks/lists/my/tasks": { tasks: f.tasks, count: f.tasks.length },
      "/homelab/services": {
        poller_running: true,
        last_cycle_at: at(0, "07:39"),
        state_available: true,
        summary: { up: 0, down: 0, unknown: 0 },
        services: f.services,
      },
      "/approvals": { approvals: f.held },
      "/activity/summary": activity(f),
      "/vault/notes": { notes: f.notes },
      "/planned/day-notes": { notes: f.dayNotes },
    };
    return path in answers ? json(answers[path]) : json({ detail: "not mocked" }, 404);
  };
}
