import type { BacklogItem } from "@/api/backlog";
import type { CardStage, Project, ProjectCard } from "@/api/projects";
import { mockProject, mockProjects } from "@/mock/projects";
import type { AffectedCard } from "@/widgets/ProjectWidget";

export type Tier = "active" | "parked" | null;

export type TieredProject = Project & { tier: Tier; last_activity_at: string };
export type TieredCard = ProjectCard & { tier: Tier; ready: boolean; moved_at: string; also_affects: string[] };

const DAY_MS = 86_400_000;
const NOW = Date.now();
const daysAgo = (days: number) => new Date(NOW - days * DAY_MS).toISOString();

export function quietText(lastActivityAt: string): string {
  const days = Math.floor((NOW - Date.parse(lastActivityAt)) / DAY_MS);
  return `quiet ${days} days`;
}

function tiered(base: Project, tier: Tier, quietDays: number, over: Partial<Project> = {}): TieredProject {
  return { ...base, ...over, tier, last_activity_at: daysAgo(quietDays) };
}

const [theBoard, agentStack, saz, homelab, vault] = [
  "the-board",
  "agent-stack",
  "sazed-chat",
  "homelab-move",
  "vault",
].map((slug) => mockProjects().find((p) => p.slug === slug)!);

export const ACTIVE_PROJECTS: TieredProject[] = [
  tiered(theBoard, "active", 0, { rank: 1 }),
  tiered(saz, "active", 2, { rank: 2 }),
  tiered(agentStack, "active", 5, { rank: 3 }),
  tiered(homelab, null, 9, { rank: 4, state: "paused" }),
  tiered(vault, "active", 14, { rank: 5 }),
];

function parkedFrom(base: Project, slug: string, title: string, headline: string, rank: number, quietDays: number): TieredProject {
  const planned = base.workstreams.slice(0, 3).map((w, i) => ({ ...w, id: `${slug}-ws${i + 1}`, cards: undefined }));
  return tiered(base, "parked", quietDays, {
    id: `proj-${slug}`,
    slug,
    title,
    summary: headline,
    headline,
    latest_update: null,
    latest_update_at: null,
    rank,
    workstreams: planned,
    current: planned[0] ? { id: planned[0].id, title: planned[0].title, status: planned[0].status } : null,
    steps_total: planned.length,
    steps_done: planned.filter((w) => w.status === "done").length,
  });
}

export const PARKED_PROJECTS: TieredProject[] = [
  parkedFrom(vault, "phone-shortcuts", "Phone shortcuts", "Two shortcuts are drafted. Nothing has shipped.", 6, 34),
  parkedFrom(agentStack, "desktop-app", "Desktop app", "The shell builds. Signing is not started.", 7, 41),
  parkedFrom(vault, "finance-import", "Finance import", "Statements parse. Categories are not decided.", 8, 58),
  parkedFrom(agentStack, "photo-archive", "Photo archive", "Only the folder plan exists.", 9, 96),
];

export interface MockBoard {
  cards: TieredCard[];
  next_ready: string[];
}

let seq = 0;
function mkCard(
  title: string,
  stage: CardStage,
  next: string,
  over: Partial<TieredCard> & { ageDays?: number } = {}
): TieredCard {
  seq += 1;
  const { ageDays = seq, ...rest } = over;
  return {
    id: `item:board-${seq}`,
    kind: "item",
    source: "manual",
    title,
    stage,
    next,
    updated_at: daysAgo(ageDays),
    done_at: stage === "done" ? daysAgo(ageDays) : null,
    session_link: null,
    pr: null,
    repo: "sazed",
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
    plan_id: null,
    plan_section: null,
    plan_version: null,
    plan_approval: null,
    started: null,
    tier: "active",
    ready: false,
    moved_at: daysAgo(ageDays),
    also_affects: [],
    ...rest,
  };
}

const READY = { ready: true };
const PARKED = { tier: "parked" as const };

export function mockBoard(): MockBoard {
  seq = 0;
  const cards = [
    mkCard("Show a Parked group on the Projects page", "next", "Ready to start", { ...READY, rank: 1, repo: "sazed-frontend" }),
    mkCard("Compute the project tier on read", "next", "Ready to start", { ...READY, rank: 2, also_affects: ["Agent stack"] }),
    mkCard("Measure cache misses in llm_calls", "next", "Step 2 is waiting on you", { ...READY, rank: 3, item_type: "optimization" }),
    mkCard("Choose where keys live", "next", "Step 2 is waiting on you", { ...READY, rank: 4, repo: "homelab", item_type: "gap" }),
    mkCard("Sync spike for the notes bridge", "next", "Current step", { ...READY, rank: 5, repo: "ai-context", workstream_id: "vault-ws2" }),
    mkCard("Rename the scout's weekly digest", "next", "Your pick, no project", { ...READY, rank: 6, item_type: "idea" }),

    mkCard("Allowed-originator rule in /events", "next", "Plan to approve, step 5 of 7 not started", { workstream_id: "agent-stack-ws5" }),
    mkCard("Thread map", "next", "Plan to approve, step 5 of 7 not started", { workstream_id: "agent-stack-ws5" }),
    mkCard("Advisor call", "next", "Blocked by step 5", { workstream_id: "agent-stack-ws6" }),
    mkCard("Watchdog timer", "next", "Blocked by step 5", { workstream_id: "agent-stack-ws6" }),
    mkCard("Thread list view", "next", "Step 7, not started", { workstream_id: "agent-stack-ws7" }),
    mkCard("Dump from Neon", "next", "Step 3, not started", { workstream_id: "homelab-ws3", repo: "homelab" }),
    mkCard("Sign the desktop build", "next", "Project parked 41 days", { ...PARKED, workstream_id: "desktop-app-ws2", repo: "sazed-frontend" }),
    mkCard("Import one bank statement", "next", "Project parked 58 days", { ...PARKED, workstream_id: "finance-import-ws1", repo: "api-gateway" }),

    mkCard("Add a status line to the board brief", "inbox", "Prioritize or dismiss", { item_type: "idea" }),
    mkCard("Retire the old project cards", "inbox", "Prioritize or dismiss", { item_type: "gap" }),
    mkCard("Projects API", "doing", "Open the PR", { workstream_id: "the-board-ws2", source: "worker", kind: "job", id: "job:projects-api" }),
    mkCard("Merge the cache fix", "needs_me", "Review and merge the PR", { workstream_id: "sazed-chat-ws2" }),
    mkCard("Board endpoint", "done", "Merged", { workstream_id: "the-board-ws1", ageDays: 3 }),
    mkCard("Card stages", "done", "Merged", { workstream_id: "the-board-ws1", ageDays: 5 }),
  ];
  return { cards, next_ready: cards.filter((c) => c.stage === "next" && c.ready).map((c) => c.id) };
}

export interface MockProjectDetail extends TieredProject {
  affected_by: AffectedCard[];
}

export function mockProjectDetail(): MockProjectDetail {
  const board = mockProject("the-board")!;
  return {
    ...board,
    tier: "active",
    last_activity_at: daysAgo(0),
    affected_by: [
      { id: "item:affects-1", title: "Router reads ready cards from the board", stage: "next", home: "Agent stack" },
      { id: "item:affects-2", title: "Notes bridge files cards under steps", stage: "doing", home: "Vault" },
      { id: "item:affects-3", title: "Chat answers what is next from ready cards", stage: "needs_me", home: "Sazed chat" },
      { id: "item:affects-4", title: "Move the board tables to the new host", stage: "inbox", home: "Homelab move" },
      { id: "item:affects-5", title: "Skill: file a cross-project card once and link the rest", stage: "done", home: "Agent stack" },
    ],
  };
}

export function mockSheetItem(): BacklogItem {
  return {
    id: "affects-1",
    type: "planned",
    status: "shortlisted",
    title: "Router reads ready cards from the board",
    summary:
      "The router picks work from the board's ready cards instead of listing every card on every step.\n\nIt lives in Agent stack. It also changes what The board and Sazed chat return.",
    why: "Next lists every open card today, so the router would rank every open card to find a handful.",
    repos: ["ai-context"],
    effort: "M",
    impact: "high",
    sources: [],
    source: "console",
    note: null,
    job_id: null,
    job_status: null,
    job_meta: null,
    rank: 2,
    created_at: daysAgo(6),
    updated_at: daysAgo(1),
    decided_at: null,
    workstream_id: "agent-stack-ws5",
    session_label: null,
    session_branch: null,
    pr_repo: null,
    pr_number: null,
  };
}

export const SHEET_ALSO_AFFECTS = ["The board", "Sazed chat"];
