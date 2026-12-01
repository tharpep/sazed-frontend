type Status = "done" | "dropped" | "needs_me" | "in_flight" | "blocked" | "next" | "planned";

const WORD: Record<string, Status> = { done: "done", fl: "in_flight", need: "needs_me", blk: "blocked", next: "next", planned: "planned", drop: "dropped" };

/** "done fl:5/15 blk:4/11" as brief steps: a status word, then cards done of total. */
function steps(spec: string, titles: Record<number, string> = {}) {
  return spec.split(" ").map((part, i) => {
    const [word, done = "0", total = "0"] = part.split(/[:/]/);
    const status = WORD[word];
    const d = Number(done);
    const t = Number(total);
    const inFlight = status === "in_flight" ? Math.min(2, t - d) : 0;
    const needsMe = status === "needs_me" ? Math.min(1, t - d) : 0;
    return {
      id: `s${i + 1}`,
      title: titles[i + 1] ?? `Step ${i + 1}`,
      position: i + 1,
      status,
      progress: { done: d, in_flight: inFlight, needs_me: needsMe, next: t - d - inFlight - needsMe, total: t },
    };
  });
}

type Row = [slug: string, title: string, state: string, rank: number | null, current: string, step: number, spec: string];

// The board_projects summary rows the H mockup drew (mockups/cards.html, 2026-11-20).
const ROWS: Row[] = [
  ["board", "The board", "active", 1, "Agents keep the board", 5, "done done done done next:7/14 done planned:4/9 planned:1/5 planned:0/2"],
  ["agent-stack", "Agent stack", "active", 2, "One stack: join worker jobs and dispatch", 6, "done done done done done fl:5/15 blk:4/11 next:0/8 planned:1/7 planned:1/7 blk:0/2"],
  ["sazed-chat", "Sazed chat", "active", 3, "Cards and widgets: quality pass", 3, "done done next:1/12 planned:0/9 planned:0/7 planned:1/2 planned:0/10"],
  ["kelsier", "Kelsier", "active", 4, "M7: agents as panes", 3, "done done next blk planned"],
  ["chat-service", "Chat service", "active", 5, "5a. Alive: residents with a life of their own", 10, "done done done done done done done done done fl:7/29 next:0/3 planned planned:0/1 planned:0/3"],
  ["display", "Display", "active", 6, "Voice latency and wake", 8, "done done done done done done done next:1/3"],
  ["agent-config", "Agent config (ai-context)", "active", 7, "Hooks, gates and skills", 2, "next:0/1 fl:1/9 planned:2/2"],
  ["homelab-move", "Homelab move", "active", 8, "Secrets and data on the homelab", 2, "done next:0/2 blk blk:0/1"],
  ["portfolio", "Portfolio", "active", 8, "Atlas", 1, "next:0/5"],
  ["vault", "Vault", "active", 9, "Phase 3: notebook service", 3, "done done next planned:0/2 planned:0/3"],
  ["finance", "Finance", "active", 10, "Recurring charges, balances and net worth", 2, "done next:0/2 planned:0/1"],
  ["knowledge-base", "Knowledge base", "active", 11, "Embedding and rerank upgrade", 2, "done next:0/2 planned:0/1"],
  ["homelab-services", "Homelab services", "active", 12, "Outage alerts and recovery", 2, "done next:0/3 planned planned planned"],
  ["email-phone", "Email and phone", "active", 13, "iPhone Shortcuts", 2, "done next planned blk planned"],
  ["browser-agent", "Browser agent", "active", 14, "Phase 2: CT 112 browser box", 3, "done done next blk blk blk"],
  ["carousel-studio", "Carousel Studio", "active", 15, "Local project persistence and project manager", 8, "done done done done done done done next done done"],
  ["console", "Sazed console", "active", null, "Build the six-hub shell", 2, "done next:17/17 planned:0/1 planned:0/5"],
  ["project-planning", "Project planning team", "active", null, "Design the planning workflow", 2, "done next:0/1"],
  ["obscura", "Obscura", "paused", null, "Core contracts and genesis scaffold", 1, "next planned planned planned"],
];

function brief([slug, title, state, rank, current, step, spec]: Row) {
  return { slug, title, state, rank, headline: `${current} is next.`, latest_update: null, steps: steps(spec, { [step]: current }) };
}

export const projectsReal = { projects: ROWS.map(brief) };

export const projectsWaiting = {
  projects: ROWS.map((row) =>
    row[0] === "sazed-chat" ? brief([...row.slice(0, 4), "Pick the card height cap", 3, "done done need:1/12 planned:0/9 planned:0/7"] as Row) : brief(row)
  ),
};

export const projectsEmpty = { projects: [] };

const LONG = "A project title that keeps going well past any width a card could give it, ".repeat(4).trim();

export const projectsLong = {
  projects: ROWS.slice(0, 3).map((row, i) => ({
    ...brief(row),
    title: `${LONG} ${i + 1}`.slice(0, 300),
    steps: steps(row[6], { [row[5]]: LONG.slice(0, 300) }),
  })),
};

export const projectsOversized = {
  projects: Array.from({ length: 60 }, (_, i) => {
    const row = ROWS[i % ROWS.length];
    return { ...brief(row), slug: `${row[0]}-${i}`, title: `${row[1]} ${i + 1}` };
  }),
};

const AGENT_STACK_UPDATE =
  "One stack seams 4, 1, 6, 2 and 3 have merged; seam 3's unattended boundary (sazed-worker#41) has not yet run for real on CT 110. Seam 5 is next.";

export const projectReal = {
  slug: "agent-stack",
  title: "Agent stack",
  state: "active",
  rank: 2,
  headline: "One stack: join worker jobs and dispatch is in flight. 5 of 11 workstreams done.",
  latest_update: AGENT_STACK_UPDATE,
  steps: steps("done done done done done fl:5/15 blk:4/11 next:0/8 planned:1/7 planned:1/7 blk:0/2", {
    1: "Shared contracts",
    2: "Check service",
    3: "Bake-offs",
    4: "Learning v1",
    5: "Router + thread map",
    6: "One stack: join worker jobs and dispatch",
    7: "Dispatch (graph engine)",
    8: "Advisor + watchdog",
    9: "Repo test suites",
    10: "Views",
    11: "Autopilot: selector, governor, digest",
  }),
};

export const projectEmpty = {
  slug: "new-idea",
  title: "New idea",
  state: "active",
  rank: null,
  headline: "No steps yet.",
  latest_update: null,
  steps: [],
};

export const projectWaiting = {
  ...projectReal,
  steps: steps("done done need:2/6 next:0/4 planned:0/3", { 3: "Pick the storage layout" }),
};

export const projectLong = {
  ...projectReal,
  title: LONG.slice(0, 300),
  latest_update: "Long update. ".repeat(400).trim(),
  steps: steps("done done fl:3/9 next planned", { 3: LONG.slice(0, 300) }),
};

export const projectOversized = {
  ...projectReal,
  steps: steps(
    Array.from({ length: 40 }, (_, i) => (i < 22 ? "done" : i === 22 ? "fl:12/40" : i % 5 === 0 ? "blk:0/3" : "planned:0/4")).join(" "),
    { 23: "The twenty-third step, with a long name that has to truncate" }
  ),
};
