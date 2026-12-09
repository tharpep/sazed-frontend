import type { BacklogItem } from "@/api/backlog";
import type { Board } from "@/api/board";
import type { CardStage, Project, ProjectCard, ProjectTier } from "@/api/projects";
import { mockProject, mockProjects } from "@/mock/projects";

const DAY_MS = 86_400_000;
const NOW = Date.now();
const daysAgo = (days: number) => new Date(NOW - days * DAY_MS).toISOString();

const base = (slug: string) => mockProjects().find((p) => p.slug === slug)!;

function tiered(project: Project, tier: ProjectTier, quietDays: number, over: Partial<Project> = {}): Project {
  return { ...project, ...over, tier, last_activity_at: daysAgo(quietDays) };
}

function parkedFrom(from: Project, slug: string, title: string, headline: string, rank: number, quietDays: number): Project {
  const steps = from.workstreams.slice(0, 3).map((w, i) => ({ ...w, id: `${slug}-ws${i + 1}`, cards: undefined }));
  return tiered(from, "parked", quietDays, {
    id: `proj-${slug}`,
    slug,
    title,
    summary: headline,
    headline,
    latest_update: null,
    latest_update_at: null,
    rank,
    workstreams: steps,
    current: steps[0] ? { id: steps[0].id, title: steps[0].title, status: steps[0].status } : null,
    steps_total: steps.length,
    steps_done: steps.filter((w) => w.status === "done").length,
  });
}

export type ProjectMix = "some" | "none" | "all";

export function mockProjectList(mix: ProjectMix): Project[] {
  const active = [
    tiered(base("the-board"), "active", 0, { rank: 1 }),
    tiered(base("sazed-chat"), "active", 2, { rank: 2 }),
    tiered(base("agent-stack"), "active", 5, { rank: 3 }),
    tiered(base("homelab-move"), null, 9, { rank: 4, state: "paused" }),
    tiered(base("vault"), "active", 14, { rank: 5 }),
  ];
  const parked = [
    parkedFrom(base("vault"), "phone-shortcuts", "Phone shortcuts", "Two shortcuts are drafted. Nothing has shipped.", 6, 34),
    parkedFrom(base("agent-stack"), "desktop-app", "Desktop app", "The shell builds. Signing is not started.", 7, 41),
    parkedFrom(base("sazed-chat"), "finance-import", "Finance import", "Statements parse. Categories are not decided.", 8, 58),
    parkedFrom(base("agent-stack"), "photo-archive", "Photo archive", "Only the folder plan exists.", 9, 96),
  ];
  if (mix === "none") return active;
  return mix === "all" ? parked : [...active, ...parked];
}

export function mockProjectDetail(slug: string): Project | null {
  const project = mockProjectList("some").find((p) => p.slug === slug);
  if (!project) return null;
  const withCards = { ...project, workstreams: mockProject(slug)?.workstreams ?? project.workstreams };
  if (slug !== "the-board") return withCards;
  return {
    ...withCards,
    affected_by: [
      { id: "affects-1", title: "Router reads ready cards from the board", stage: "next", home: "agent-stack" },
      { id: "affects-2", title: "Notes bridge files cards under steps", stage: "doing", home: "vault" },
      { id: "affects-3", title: "Chat answers what is next from ready cards", stage: "needs_me", home: "sazed-chat" },
      { id: "affects-4", title: "Move the board tables to the new host", stage: "inbox", home: "homelab-move" },
      { id: "affects-5", title: "Skill: file a cross-project card once and link the rest", stage: "done", home: "agent-stack" },
    ],
  };
}

let seq = 0;
function mkCard(title: string, stage: CardStage, next: string, over: Partial<ProjectCard> & { ageDays?: number } = {}): ProjectCard {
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

export type BoardShape = "mixed" | "allReady" | "noneReady";

export function mockCards(shape: BoardShape): ProjectCard[] {
  seq = 0;
  const ready = { ready: true };
  const parked = { tier: "parked" as const };
  const picks = [
    mkCard("Show a Parked group on the Projects page", "next", "Ready to start", { ...ready, rank: 1, repo: "sazed-frontend" }),
    mkCard("Router reads ready cards from the board", "next", "Ready to start", {
      ...ready,
      id: "item:affects-1",
      rank: 2,
      also_affects: ["the-board", "sazed-chat"],
    }),
    mkCard("Measure cache misses in llm_calls", "next", "Step 2 is waiting on you", { ...ready, rank: 3, item_type: "optimization" }),
    mkCard("Choose where keys live", "next", "Step 2 is waiting on you", { ...ready, rank: 4, repo: "homelab", item_type: "gap" }),
    mkCard("Sync spike for the notes bridge", "next", "Current step", { ...ready, rank: 5, repo: "ai-context", workstream_id: "vault-ws2" }),
    mkCard("Rename the scout's weekly digest", "next", "Your pick, no project", { ...ready, rank: 6, item_type: "idea" }),
  ];
  const rest = [
    mkCard("Allowed-originator rule in /events", "next", "Plan to approve, step 5 of 7 not started", { workstream_id: "agent-stack-ws5" }),
    mkCard("Thread map", "next", "Plan to approve, step 5 of 7 not started", { workstream_id: "agent-stack-ws5" }),
    mkCard("Advisor call", "next", "Blocked by step 5", { workstream_id: "agent-stack-ws6" }),
    mkCard("Watchdog timer", "next", "Blocked by step 5", { workstream_id: "agent-stack-ws6" }),
    mkCard("Thread list view", "next", "Step 7, not started", { workstream_id: "agent-stack-ws7" }),
    mkCard("Dump from Neon", "next", "Step 3, not started", { workstream_id: "homelab-ws3", repo: "homelab" }),
    mkCard("Sign the desktop build", "next", "Project parked 41 days", { ...parked, workstream_id: "desktop-app-ws2", repo: "sazed-frontend" }),
    mkCard("Import one bank statement", "next", "Project parked 58 days", { ...parked, workstream_id: "finance-import-ws1", repo: "api-gateway" }),
  ];
  const others = [
    mkCard("Add a status line to the board brief", "inbox", "Prioritize or dismiss", { item_type: "idea" }),
    mkCard("Retire the old project cards", "inbox", "Prioritize or dismiss", { item_type: "gap" }),
    mkCard("Projects API", "doing", "Open the PR", { workstream_id: "the-board-ws2", source: "worker", kind: "job", id: "job:projects-api" }),
    mkCard("Merge the cache fix", "needs_me", "Review and merge the PR", { workstream_id: "sazed-chat-ws2" }),
    mkCard("Board endpoint", "done", "Merged", { workstream_id: "the-board-ws1", ageDays: 3 }),
    mkCard("Card stages", "done", "Merged", { workstream_id: "the-board-ws1", ageDays: 5 }),
  ];
  if (shape === "allReady") return [...picks, ...rest.map((c) => ({ ...c, ready: true, tier: "active" as const })), ...others];
  if (shape === "noneReady") return [...picks.map((c) => ({ ...c, ready: false })), ...rest, ...others];
  return [...picks, ...rest, ...others];
}

export function mockBoard(shape: BoardShape): Board {
  const cards = mockCards(shape);
  const counts: Record<CardStage, number> = { inbox: 0, next: 0, doing: 0, needs_me: 0, done: 0 };
  for (const c of cards) counts[c.stage] += 1;
  return { stages: ["inbox", "next", "doing", "needs_me", "done"], counts, cards };
}

const ITEM_STATUS: Record<CardStage, BacklogItem["status"]> = {
  inbox: "new",
  next: "shortlisted",
  doing: "approved",
  needs_me: "approved",
  done: "done",
};

export function mockItems(shape: BoardShape): BacklogItem[] {
  return mockCards(shape)
    .filter((c) => c.kind === "item")
    .map((c) => {
      const sheet = c.id === "item:affects-1";
      return {
        id: c.id.slice("item:".length),
        type: "planned",
        status: ITEM_STATUS[c.stage],
        title: c.title,
        summary: sheet
          ? "The router picks work from the board's ready cards instead of listing every card on every step.\n\nIt lives in Agent stack. It also changes what The board and Sazed chat return."
          : "",
        why: sheet ? "Next lists every open card today, so the router would rank every open card to find a handful." : "",
        repos: c.repo ? [c.repo] : [],
        effort: sheet ? "M" : null,
        impact: sheet ? "high" : null,
        sources: [],
        source: "console",
        note: null,
        job_id: null,
        job_status: null,
        job_meta: null,
        rank: c.rank,
        created_at: daysAgo(6),
        updated_at: c.updated_at,
        decided_at: null,
        workstream_id: c.workstream_id,
      } satisfies BacklogItem;
    });
}
