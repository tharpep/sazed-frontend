import { resolveMap, type DraftStop, type MapCard, type MockPlan } from "./model";

let seq = 0;
function card(stage: MapCard["stage"], title: string, extra: Partial<MapCard> = {}): MapCard {
  seq += 1;
  return { id: `a${seq.toString(16).padStart(7, "0")}`, title, stage, ...extra };
}

const lanes = [
  { id: "base", name: "Foundations", sub: "live before map v4" },
  { id: "attended", name: "Attended lane", sub: "Claude Code with profile subagents; Sazed sees and records" },
  { id: "one", name: "One stack", sub: "join worker jobs and dispatch" },
  { id: "core", name: "Sazed core", sub: "map v7: one choke point, then abilities" },
  { id: "unattended", name: "Unattended", sub: "dispatch, watchdog, autopilot" },
];

const stops: DraftStop[] = [
  { id: "contracts", lane: "base", title: "Shared contracts", sub: "job and event shapes", status: "done" },
  { id: "check", lane: "base", title: "Check service", sub: "jailed checks per repo", status: "done" },
  { id: "bakeoffs", lane: "base", title: "Bake-offs", sub: "models judged on real tasks", status: "done" },
  { id: "learning", lane: "base", title: "Learning v1", sub: "failure lessons fed back", status: "done" },
  {
    id: "router",
    lane: "base",
    title: "Router + thread map",
    sub: "unattended GitHub work runs as worker jobs",
    links: ["step:router"],
    closed: "done",
    cards: [card("done", "Allowed-originator rule for /events", { pr: "sazed#180" })],
  },

  {
    id: "profiles",
    lane: "attended",
    title: "Profile subagents",
    sub: "scout, design, second opinion",
    links: ["item:profiles"],
    cards: [card("done", "Add scout, design and second-opinion profiles", { pr: "ai-context#88" })],
  },
  {
    id: "test-lock",
    lane: "attended",
    title: "Test lock",
    sub: "builders cannot edit tests",
    links: ["item:test-lock"],
    cards: [card("done", "Tie the test lock to the builder profiles", { pr: "ai-context#91" })],
  },
  { id: "output-style", lane: "attended", title: "Everyday output style", sub: "one short always-on style", status: "done" },
  {
    id: "review-brief",
    lane: "attended",
    title: "Review brief",
    sub: "mock one real brief first",
    links: ["item:review-brief"],
    cards: [card("doing", "Mock one real review brief before building the brief", { next: "Session running" })],
  },
  {
    id: "homelab-sessions",
    lane: "attended",
    title: "Sessions from any device",
    sub: "homelab Claude Code, driven from the phone",
    links: ["item:homelab-sessions"],
    cards: [
      card("done", "Session hooks report to Sazed", { pr: "ai-context#93" }),
      card("doing", "Homelab Claude Code sessions driven from any device", { next: "PR open", pr: "sazed#259" }),
      card("next", "Resume a session from the console", { ready: true }),
    ],
  },
  {
    id: "setup-proposals",
    lane: "attended",
    title: "Setup proposals",
    sub: "Sazed proposes skills and rules as PRs",
    links: ["item:setup-proposals"],
    cards: [card("next", "Claude Code setup proposals: Sazed proposes a skill", { ready: true })],
  },

  {
    id: "agy-adapter",
    lane: "one",
    title: "agy adapter fix",
    sub: "misreads denials and timeouts",
    links: ["item:agy"],
    cards: [card("doing", "Worker's agy adapter misreads denials and timeouts", { next: "Agent working" })],
  },
  {
    id: "mcp-safety",
    lane: "one",
    title: "MCP safety",
    sub: "registry writes can grant tools",
    links: ["item:mcp-safety", "item:mcp-audit"],
    cards: [
      card("needs_me", "MCP safety and structure: registry writes can grant tools", { next: "Plan to approve" }),
      card("next", "Gateway MCP: audit the server and its tool exposure", { ready: true }),
    ],
  },
  {
    id: "guards",
    lane: "one",
    title: "Approved guards load",
    sub: "into later runs",
    links: ["item:guards"],
    cards: [card("next", "Approved guards load into later runs", { ready: false, next: "Waits on MCP safety" })],
  },
  {
    id: "protocol",
    lane: "one",
    title: "Protocol verdicts",
    sub: "AGENTS.md now, ACP at the harness",
    links: ["item:protocol"],
    cards: [card("next", "Protocol verdicts: AGENTS.md now, ACP at the harness", { ready: true })],
  },
  {
    id: "docs",
    lane: "one",
    title: "Refresh the stack docs",
    sub: "after the join lands",
    links: ["item:docs"],
    cards: [card("next", "Refresh agent-stack.md and architecture.md", { ready: false })],
  },

  {
    id: "choke",
    lane: "core",
    title: "Choke point and change record",
    sub: "every write through one door",
    links: ["plan:p27-choke-point"],
    cards: [
      card("done", "Slice 1: one door for writes", { pr: "sazed#249" }),
      card("done", "Slice 2: the change record", { pr: "sazed#251" }),
      card("done", "Slice 3: notes filer through the check", { pr: "sazed#253" }),
      card("doing", "Slice 4: homelab restarts through the check", { pr: "sazed#258" }),
    ],
  },
  {
    id: "digest",
    lane: "core",
    title: "Digest from the record",
    sub: "the tell in act-then-tell",
    links: ["item:digest"],
    cards: [card("next", "Digest from the change record", { ready: true })],
  },
  {
    id: "undo",
    lane: "core",
    title: "Undo on notes filing",
    sub: "undo recipes and drills",
    links: ["item:undo"],
    cards: [card("next", "Undo, proven on notes filing", { ready: false })],
  },
  {
    id: "restarts",
    lane: "core",
    title: "Homelab restarts",
    sub: "allowlist, cooldowns",
    links: ["item:restarts"],
    cards: [card("next", "Homelab restarts on the core", { ready: false })],
  },
  {
    id: "ability",
    lane: "core",
    title: "Ability levels",
    sub: "per-ability ladders the choke point reads",
    links: ["item:ability"],
    cards: [card("next", "Ability levels: per-ability ladders", { ready: false })],
  },
  {
    id: "skills",
    lane: "core",
    title: "Skills from procedures",
    sub: "SKILL.md, run through the check",
    links: ["item:skills"],
    cards: [card("next", "Skills from procedures", { ready: false })],
  },

  {
    id: "dispatch",
    lane: "unattended",
    title: "Dispatch unattended",
    sub: "D0 to D6 done; D7 waits on One stack",
    links: ["step:dispatch"],
    blocked: true,
    cards: [
      card("done", "An earlier check can neuter the config check", { pr: "sazed-worker#41" }),
      card("next", "Run Dispatch unattended on the homelab", { ready: false }),
      card("next", "Bounded repair loop when a check fails", { ready: false }),
    ],
  },
  {
    id: "watchdog",
    lane: "unattended",
    title: "Advisor + watchdog",
    sub: "process groups, loop detection",
    links: ["step:watchdog"],
    cards: [
      card("next", "Worker process group watchdog", { ready: false }),
      card("next", "Watchdog as code rules: loop detection", { ready: false }),
    ],
  },
  {
    id: "tests",
    lane: "unattended",
    title: "Repo test suites",
    sub: "pytest in CI for every repo",
    links: ["step:tests"],
    cards: [
      card("done", "knowledge-base test suite via dispatch", { pr: "knowledge-base#29" }),
      card("done", "Run sazed's migrations against Postgres", { pr: "sazed#232" }),
      card("next", "Test suites for every repo, run in CI", { ready: true }),
    ],
  },
  { id: "autopilot", lane: "unattended", title: "Autopilot", sub: "picks ready cards, emits dispatch plans", status: "blocked" },
  { id: "views", lane: "unattended", title: "Live views", sub: "streamed runs, inline PR diffs", status: "planned" },
];

const edges = [
  { from: "contracts", to: "check" },
  { from: "check", to: "bakeoffs" },
  { from: "bakeoffs", to: "learning" },
  { from: "learning", to: "router" },
  { from: "router", to: "agy-adapter", label: "worker jobs" },
  { from: "profiles", to: "test-lock" },
  { from: "test-lock", to: "review-brief" },
  { from: "homelab-sessions", to: "setup-proposals" },
  { from: "agy-adapter", to: "dispatch", label: "adapters" },
  { from: "mcp-safety", to: "guards" },
  { from: "guards", to: "dispatch", label: "jailed checks" },
  { from: "protocol", to: "docs" },
  { from: "choke", to: "digest", label: "the record" },
  { from: "choke", to: "undo" },
  { from: "choke", to: "restarts" },
  { from: "undo", to: "ability" },
  { from: "ability", to: "skills" },
  { from: "dispatch", to: "autopilot" },
  { from: "watchdog", to: "autopilot", label: "stop rules" },
];

export const agentStackPlan: MockPlan = {
  slug: "agent-stack-v7",
  title: "Agent stack, end goal",
  state: "active",
  version: 7,
  updated: "map updated yesterday",
  sections: {},
  map: resolveMap(lanes, stops, edges),
};
