import type { BacklogItem } from "@/api/backlog";
import type { LiveDone, LiveHelper, LiveNeed, LiveOpenUnit, LivePart, LivePayload, LiveProject } from "@/api/live";
import type { ProjectCard, WaitKind } from "@/api/projects";

export const DATA_SETS = ["real", "quiet", "worst", "empty", "error", "loading", "file"] as const;
export type DataSet = (typeof DATA_SETS)[number];
export const NOW_FAILS = ["refresh", "silent", "partial"] as const;
export type NowFail = (typeof NOW_FAILS)[number] | null;

const PC = "Studio PC";
const START = Date.now();
const MINUTE = 60;
const HOUR = 3600;
const ago = (seconds: number) => new Date(START - seconds * 1000).toISOString();

const TITLES = {
  "trail-maps": "Trail maps",
  workshop: "Workshop",
  "seed-shelf": "Seed shelf",
  harbor: "Harbor diary",
  radio: "Quiet radio",
  recipes: "Recipe box",
  letters: "Old letters",
  rain: "Rain gauge",
  bikes: "Bike shed",
  tide: "Tide clock",
  fields: "Field notes",
  press: "Small press",
  sky: "Night sky",
  lantern: "Lantern",
} as const;
type Slug = keyof typeof TITLES;

const PARTS: Partial<Record<Slug, string[]>> = {
  "trail-maps": ["Paths", "Pocket map"],
  workshop: ["Tool wall", "Bench", "Orders", "Safety checks"],
  harbor: ["The reading room", "A keeper", "The cellar"],
  recipes: ["Front page", "Dishes", "Shopping"],
  press: ["Paper stock", "Printer"],
  sky: ["Star list", "Your telescopes"],
  lantern: ["Night watch"],
};

interface On {
  project: string | null;
  part: string | null;
}

function at(slug: Slug, part?: string): On {
  const n = part ? (PARTS[slug] ?? []).indexOf(part) : -1;
  return { project: slug, part: n < 0 ? null : `part-${n}` };
}

let ids = 0;
const plan = (on: On, short: string, hours: number): LiveNeed => ({
  kind: "plan",
  act: "plan",
  title: `${short}, with every case written down`,
  short,
  source: "plan",
  since: ago(hours * HOUR),
  ref: { card_id: `item:card-${++ids}`, plan_id: "plan-1" },
  blocking: false,
  ...on,
});

const cardRow = (act: WaitKind, title: string) => (on: On, short: string, hours: number): LiveNeed => ({
  kind: "card",
  act,
  title,
  source: `${short}, as agreed`,
  source_short: short,
  since: ago(hours * HOUR),
  ref: { card_id: `item:card-${++ids}` },
  blocking: false,
  ...on,
});
const merge = cardRow("merge", "Ready to merge");
const hand = cardRow("hand", "Things only you can do");

const say = (on: On, step: string, text: string, hours: number): LiveNeed => ({
  kind: "card",
  act: "say",
  title: text,
  source: step,
  since: ago(hours * HOUR),
  ref: {},
  blocking: false,
  ...on,
});

const REAL_NEEDS: LiveNeed[] = [
  plan(at("harbor", "A keeper"), "The gate opens by the tide table", 13),
  plan(at("harbor", "The reading room"), "Visitors sign a paper log", 13),
  plan(at("harbor", "The cellar"), "Cellar shelves get numbers", 13),
  plan(at("press", "Printer"), "The printer picks its own tray", 13),
  plan(at("press", "Paper stock"), "Paper weights are listed", 13),
  plan(at("workshop", "Tool wall"), "Each drawer gets a label", 13),
  plan(at("workshop", "Safety checks"), "The vice is checked before use", 13),
  merge(at("sky", "Star list"), "Star names gain their other spellings", 13),
  merge(at("sky", "Your telescopes"), "Cloud cover shows by the hour", 13),
  plan(at("sky", "Your telescopes"), "The viewing log keeps the weather", 13),
  merge(at("recipes", "Dishes"), "Dishes sort by season", 13),
  merge(at("recipes", "Front page"), "The front page shows the soup of the day", 13),
  merge(at("recipes", "Shopping"), "The shopping list groups by aisle", 13),
  merge(at("lantern", "Night watch"), "The lamp timer follows sunset", 12.8),
  merge(at("trail-maps", "Pocket map"), "The pocket map folds in three", 12.5),
  merge(at("trail-maps", "Paths"), "Path colours match the signs", 12.5),
  plan(at("harbor", "The reading room"), "The reading lamp dims after dusk", 11.7),
  plan(at("harbor", "A keeper"), "The keeper keeps a weather book", 11.7),
  plan(at("workshop", "Bench"), "Borrowed tools get a due day", 11.7),
  plan(at("workshop", "Orders"), "Timber orders go out on Fridays", 11.7),
  merge(at("recipes"), "Recipe cards print two to a sheet", 11.5),
  merge(at("recipes"), "The about page lists the cooks", 11.5),
  merge(at("trail-maps", "Paths"), "The ridge walk shows its height", 11.2),
  hand(at("workshop", "Tool wall"), "Hang the new tool board", 10),
  hand(at("press", "Printer"), "Change the roller on the printer", 9),
  say(at("press", "Paper stock"), "Spring booklet", "Choose the paper for the spring booklet", 8),
  say(at("sky", "Your telescopes"), "Winter viewing", "Say which telescope goes out first", 7),
];

const helpers = (...named: [string, number][]): LiveHelper[] => named.map(([name, minutes]) => ({ name, since: ago(minutes * MINUTE) }));

function session(id: string, title: string, over: Partial<LiveOpenUnit>): LiveOpenUnit {
  return {
    kind: "session",
    id,
    title,
    state: "working",
    since: ago(8 * MINUTE),
    doing: null,
    asks: null,
    last_step_at: ago(5),
    helpers: [],
    pulse: null,
    computer: PC,
    project: null,
    ...over,
  };
}

const BUSY = [1, 4, 5, 14, 7, 3, 3, 2, 8, 11, 16, 0];

const REAL_OPEN: LiveOpenUnit[] = [
  session("s-tv", "Hallway screen setup", {
    since: ago(6 * MINUTE),
    doing: "Step 1 of 3: Find the hallway screen on the network",
    last_step_at: ago(3.6 * MINUTE),
    helpers: helpers(["web-fetch", 6]),
    pulse: [3, 2, 2, 0, 0, 0, 0, 0, 0, 0, 0, 0],
  }),
  session("s-review", "Open orders review", {
    since: ago(6.7 * MINUTE),
    doing: "Step 2 of 8: Check what the order page can already do",
    helpers: helpers(["build", 6], ["build-unchecked", 6], ["build-unchecked", 1], ["research", 0.3]),
    pulse: [0, 0, 0, 1, 1, 0, 0, 0, 5, 14, 16, 1],
    project: "workshop",
  }),
  session("s-harbor", "Harbor diary runner setup", {
    doing: "PR #87",
    helpers: helpers(["test-write", 7], ["test-write", 7], ["test-write", 7], ["build", 6], ["test-write", 0.2], ["review-deep", 0.2]),
    pulse: BUSY,
    project: "harbor",
  }),
  session("s-recipes", "Recipe box review", {
    doing: "Last commit on feature/winter-soups",
    last_step_at: ago(20),
    pulse: [2, 4, 1, 1, 2, 4, 1, 0, 2, 0, 2, 0],
    project: "recipes",
  }),
  session("s-handoff", "Harbor handoff notes", { state: "your_turn", doing: "Step 4 of 4: Write the summary", last_step_at: ago(8 * MINUTE) }),
  session("s-new", "New session", { state: "your_turn", since: ago(13 * HOUR), last_step_at: ago(13 * HOUR), computer: null }),
];

const done = (kind: LiveDone["kind"], title: string, hours: number, outcome: LiveDone["outcome"] = "done"): LiveDone => ({
  kind,
  id: `d-${title}`,
  title,
  outcome,
  finished_at: ago(hours * HOUR),
  project: null,
});

const RECENT: LiveDone[] = [
  done("automation", "Weather summary", 5.2),
  done("automation", "Daily look around", 6.1),
  done("job", "Look around: second opinion", 6.1),
  done("job", "Look around: the shed", 6.2),
  done("session", "Pencils for the sketch wall", 11.2),
  done("session", "Lantern planning", 11.2),
  done("session", "names-1a", 12.6),
  done("session", "names-2b", 12.6),
];

const ACTIVE = Object.keys(TITLES) as Slug[];

const realParts = (slug: Slug): LivePart[] => (PARTS[slug] ?? []).map((name, i) => ({ id: `part-${i}`, name }));

const LONG_PARTS = ["Shared shelves and rules for drawings", "Drawings and letters read by hand", "When the house is empty", "Moods", "Tides and visitors"];
const worstParts = (): LivePart[] => LONG_PARTS.map((name, i) => ({ id: `part-${i}`, name }));
const LONG_WAIT = "Every page of the old letters is typed out again and checked against the paper";
const LONG_TITLE = "Living Harbor diary for friends and family";
const WORST_COUNTS = [15, 4, 3, 3, 3, 2, 2, 2, 1, 1, 1, 1, 1];

function projects(needs: LiveNeed[], open: LiveOpenUnit[], partsOf: (slug: Slug) => LivePart[]): LiveProject[] {
  return ACTIVE.map((slug, i) => {
    const waits = needs.some((n) => n.project === slug);
    const runs = open.some((u) => u.project === slug);
    return {
      slug,
      title: TITLES[slug],
      state: waits ? "needs_you" : runs ? "running" : "ready",
      step: { position: (i % 6) + 1, title: "The next step", done: (i * 3) % 9, total: 9 + (i % 5) },
      parts: partsOf(slug).filter((part) => needs.some((n) => n.project === slug && n.part === part.id)),
    };
  });
}

function worstNeeds(): LiveNeed[] {
  const found = ACTIVE.flatMap((slug, i) =>
    Array.from({ length: WORST_COUNTS[i] }, (_, j) => {
      const n = i === 0 ? [0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 2, 2, 3, 4, 5][j] : j;
      const on = { project: slug, part: n < LONG_PARTS.length ? `part-${(n + i) % LONG_PARTS.length}` : null };
      const make = j % 2 ? merge : j % 4 === 2 ? hand : plan;
      return make(on, j % 3 === 0 ? LONG_WAIT : "The keeper keeps a weather book", 2 + i * 5 + j);
    })
  );
  const stop = (i: number, over: Partial<LiveNeed>) =>
    (found[i] = { ...found[i], act: null, blocking: true, short: undefined, source_short: undefined, ...over });
  stop(8, {
    kind: "job",
    act: "answer",
    title: "Should the old letters be kept when a visitor asks for them to be thrown away, or only hidden?",
    ref: { card_id: "item:card-ask", job_id: "job-1" },
  });
  stop(16, { kind: "card", act: "answer", title: "Approve the job", source: "Print the winter catalogue again with the corrected prices" });
  stop(20, { kind: "held", title: "Send the winter catalogue to 214 people", ref: { approval_id: "a-1" }, project: null, part: null });
  stop(23, { kind: "dispatch", title: "Two of nine tasks stopped at the same step", ref: { id: "run-1" }, part: null });
  found[30] = say({ project: "bikes", part: "part-1" }, "Winter catalogue", "Choose the cover for the winter catalogue", 30);
  found[34] = { ...found[34], act: "answer", title: "Review it" };
  found[39] = {
    kind: "confirmations",
    title: "3 confirmations wait in chat",
    source: "Chat",
    since: null,
    ref: {},
    blocking: false,
    project: null,
    part: null,
  };
  return found.sort((a, b) => Number(b.blocking) - Number(a.blocking));
}

const WORST_OPEN: LiveOpenUnit[] = [
  session("w-1", "Living Harbor diary runner setup on the second computer in the studio", {
    state: "needs_you",
    asks: "Which of the two addresses should the harbor test use when both of them answer?",
    since: ago(42 * MINUTE),
    project: "trail-maps",
  }),
  session("w-2", "Harbor diary, second pass", {
    doing: "Step 11 of 24: Work out every reading again from the diary and compare",
    helpers: helpers(["test-write", 7], ["test-write", 7], ["test-write", 7], ["build", 6], ["build", 6], ["review-deep", 5], ["review", 3], ["research", 1]),
    pulse: BUSY,
    project: "trail-maps",
  }),
  session("w-3", "Open orders review", { doing: "Step 2 of 8: Check the order page", pulse: BUSY, project: "workshop" }),
  session("w-4", "Tide clock repair", { doing: "Step 3 of 5: Wait for the tide", since: ago(5 * HOUR), last_step_at: ago(3 * HOUR), pulse: Array(12).fill(0), project: "tide" }),
  session("w-5", "Hallway screen setup", { doing: "Step 1 of 3: Find the hallway screen", pulse: [3, 2, 2, 0, 0, 0, 0, 0, 0, 0, 0, 0] }),
  session("w-6", "Harbor handoff notes", { state: "your_turn", doing: "Step 4 of 4: Write the summary", last_step_at: ago(26 * HOUR) }),
];

const QUIET_OPEN = [session("q-1", "Harbor diary runner setup", { doing: "Step 3 of 5: Try it on the phone", helpers: helpers(["build", 4]), pulse: BUSY, project: "harbor" })];

const ROWS: Record<"real" | "quiet" | "worst" | "empty", { needs: LiveNeed[]; open: LiveOpenUnit[]; recent: LiveDone[] }> = {
  real: { needs: REAL_NEEDS, open: REAL_OPEN, recent: RECENT },
  quiet: { needs: [], open: QUIET_OPEN, recent: RECENT.slice(0, 4) },
  worst: { needs: worstNeeds(), open: WORST_OPEN, recent: [done("job", LONG_WAIT, 0.4, "failed"), done("job", "Print the catalogue", 1, "timed_out"), ...RECENT.slice(0, 6)] },
  empty: { needs: [], open: [], recent: [] },
};

function feed(set: keyof typeof ROWS, fail: NowFail): LivePayload {
  const { open, recent } = ROWS[set];
  const needs = fail === "partial" ? [] : ROWS[set].needs;
  const now = new Date().toISOString();
  const listed = set === "empty" ? [] : projects(needs, open, set === "worst" ? worstParts : realParts);
  return {
    now,
    pulse_end: now,
    last_event_at: now,
    needs_you: needs,
    open,
    computers: [{ name: PC, heard_at: fail === "silent" ? ago(12 * MINUTE) : now }],
    recent,
    projects: listed.map((p, i) => (set === "worst" && i === 0 ? { ...p, title: LONG_TITLE } : p)),
    maps: [
      { slug: "plan-1", title: "Where the harbor diary starts", updated_at: ago(7 * 24 * HOUR) },
      { slug: "plan-2", title: "Active and parked", updated_at: ago(21 * 24 * HOUR) },
    ].slice(0, set === "empty" ? 0 : 2),
    degraded: fail === "partial" ? ["command"] : [],
  };
}

const cardTitle = (need: LiveNeed) => (need.kind === "plan" ? need.title : need.source);

function item(id: string, need: LiveNeed): BacklogItem {
  const merges = need.act === "merge";
  return {
    id,
    type: "planned",
    status: "shortlisted",
    title: cardTitle(need),
    summary: "A made-up card for this mock.",
    why: "",
    repos: ["example/harbor"],
    effort: null,
    impact: null,
    sources: [],
    source: "console",
    note: null,
    job_id: null,
    job_status: null,
    job_meta: null,
    rank: null,
    created_at: ago(30 * HOUR),
    updated_at: need.since ?? ago(HOUR),
    decided_at: null,
    ...(merges && { session_label: "made-up-session", session_branch: "feature/made-up", pr_repo: "example/harbor", pr_number: 87 }),
  };
}

function card(id: string, need: LiveNeed, approvedAt?: string): ProjectCard {
  const merges = need.act === "merge";
  const plans = need.kind === "plan";
  return {
    id: `item:${id}`,
    kind: "item",
    source: "console",
    title: cardTitle(need),
    stage: merges || need.blocking ? "needs_me" : "next",
    next: approvedAt ? "Ready to start" : plans ? "Plan to approve" : need.title,
    updated_at: need.since ?? ago(HOUR),
    repo: "harbor",
    item_type: "planned",
    effort: null,
    impact: null,
    rank: null,
    workstream_id: null,
    actions: [],
    job_id: null,
    job_status: null,
    ci_state: null,
    fix_count: null,
    pr_number: null,
    pr_url: null,
    pr_draft: null,
    plan_id: plans ? "plan-1" : null,
    plan_section: null,
    plan_version: plans ? 2 : null,
    ...(plans && { plan_approval: approvedAt ? { at: approvedAt, by: "pryce", plan: "plan-1", version: 2, section: null, changed_since: false } : null, started: null }),
    ...(merges && {
      pr: {
        repo: "example/harbor",
        number: 87,
        url: "https://example.com/87",
        state: "open",
        checks: { state: "passing", passed: 6, total: 6, runs: [] },
        review: null,
        additions: 120,
        deletions: 34,
        merged_at: null,
        fetched_at: ago(4 * MINUTE),
      },
    }),
  } as ProjectCard;
}

const STEPS = ["Edited the page", "Ran the tests", "Read the drawing", "Searched for the old name", "Read the plan"];

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

export function createNowAnswers(set: DataSet, fail: NowFail, original: typeof window.fetch) {
  const approved = new Map<string, string>();
  let reads = 0;
  let last: LivePayload | null = null;

  async function live(): Promise<Response> {
    if (set === "loading") return new Promise(() => undefined);
    if (set === "error" || (fail === "refresh" && reads++ > 0)) return json({ detail: "offline" }, 500);
    const whole: LivePayload = set === "file" ? await (await original("/now-feed.json")).json() : feed(set, fail);
    last ??= whole;
    return json({ ...whole, needs_you: whole.needs_you.filter((n) => !approved.has(n.ref.card_id ?? "")) });
  }

  return async (url: URL): Promise<Response> => {
    const path = url.pathname.replace(/^\/(api|gw)(?=\/)/, "").replace(/\/$/, "");
    if (path === "/board/live") return live();
    if (path === "/backlog") return json({ items: [] });
    if (path === "/plans") return json({ plans: [] });
    const unit = path.match(/^\/sessions\/([^/]+)$/);
    if (unit) {
      const steps = STEPS.map((text, i) => ({ ts: 0, at: ago((STEPS.length - i) * 25), seq: i, kind: "tool", tool: null, target: null, text, error: false }));
      return json({ session_id: unit[1], agents: [{ agent_id: null, agent_type: null, state: "running", first_at: null, last_at: null, steps }] });
    }
    const [, id, action] = path.match(/^\/(?:backlog\/|board\/item:|board\/item%3A)([^/]+)(?:\/(.+))?$/i) ?? [];
    const need = id && last?.needs_you.find((n) => n.ref.card_id === `item:${id}`);
    if (!need) return json({ detail: "not mocked" }, 404);
    if (action === "approve-plan") {
      approved.set(`item:${id}`, new Date().toISOString());
      return json({ changed: true, card: card(id, need, approved.get(`item:${id}`)) });
    }
    if (action) return json({ detail: "This mock can only approve a plan" }, 409);
    return json(path.startsWith("/board/") ? card(id, need, approved.get(`item:${id}`)) : item(id, need));
  };
}
