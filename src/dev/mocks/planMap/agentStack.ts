import type { MapCard } from "@/api/plans";

import { itemId, serveMap, type DraftStop, type MockPlan } from "./model";

let seq = 0;
function card(stage: MapCard["stage"], title: string): MapCard {
  seq += 1;
  return { id: itemId(`a${seq.toString(16).padStart(7, "0")}`), title, stage };
}

const lanes = [
  { id: "base", name: "Foundations", sub: "live before map v4" },
  { id: "attended", name: "Attended lane", sub: "Claude Code with profile subagents; Sazed sees and records" },
  { id: "one", name: "One stack", sub: "join worker jobs and dispatch" },
  { id: "core", name: "Sazed core", sub: "map v7: one choke point, then abilities" },
  { id: "unattended", name: "Unattended", sub: "dispatch, watchdog, autopilot" },
];

const drafts: DraftStop[] = [
  { id: "contracts", lane: "base", title: "Shared contracts", sub: "job and event shapes", status: "done" },
  { id: "check", lane: "base", title: "Check service", sub: "jailed checks per repo", status: "done" },
  { id: "bakeoffs", lane: "base", title: "Bake-offs", sub: "models judged on real tasks", status: "done" },
  { id: "learning", lane: "base", title: "Learning v1", sub: "failure lessons fed back", status: "done" },
  {
    id: "router",
    lane: "base",
    title: "Router + thread map",
    sub: "unattended GitHub work runs as worker jobs",
    cards: [card("done", "Allowed-originator rule for /events")],
  },

  {
    id: "profiles",
    lane: "attended",
    title: "Profile subagents",
    sub: "scout, design, second opinion",
    cards: [card("done", "Add scout, design and second-opinion profiles")],
  },
  {
    id: "test-lock",
    lane: "attended",
    title: "Test lock",
    sub: "builders cannot edit tests",
    cards: [card("done", "Tie the test lock to the builder profiles")],
  },
  { id: "output-style", lane: "attended", title: "Everyday output style", sub: "one short always-on style", status: "done" },
  {
    id: "review-brief",
    lane: "attended",
    title: "Review brief",
    sub: "mock one real brief first",
    cards: [card("doing", "Mock one real review brief before building the brief")],
  },
  {
    id: "homelab-sessions",
    lane: "attended",
    title: "Sessions from any device",
    sub: "homelab Claude Code, driven from the phone",
    cards: [
      card("done", "Session hooks report to Sazed"),
      card("doing", "Homelab Claude Code sessions driven from any device"),
      card("next", "Resume a session from the console"),
    ],
  },
  {
    id: "setup-proposals",
    lane: "attended",
    title: "Setup proposals",
    sub: "Sazed proposes skills and rules as PRs",
    cards: [card("next", "Claude Code setup proposals: Sazed proposes a skill")],
  },

  {
    id: "agy-adapter",
    lane: "one",
    title: "agy adapter fix",
    sub: "misreads denials and timeouts",
    cards: [card("doing", "Worker's agy adapter misreads denials and timeouts")],
  },
  {
    id: "mcp-safety",
    lane: "one",
    title: "MCP safety",
    sub: "registry writes can grant tools",
    cards: [
      card("needs_me", "MCP safety and structure: registry writes can grant tools"),
      card("next", "Gateway MCP: audit the server and its tool exposure"),
    ],
  },
  {
    id: "guards",
    lane: "one",
    title: "Approved guards load",
    sub: "into later runs",
    cards: [card("next", "Approved guards load into later runs")],
  },
  {
    id: "protocol",
    lane: "one",
    title: "Protocol verdicts",
    sub: "AGENTS.md now, ACP at the harness",
    cards: [card("next", "Protocol verdicts: AGENTS.md now, ACP at the harness")],
  },
  {
    id: "docs",
    lane: "one",
    title: "Refresh the stack docs",
    sub: "after the join lands",
    cards: [card("next", "Refresh agent-stack.md and architecture.md")],
  },

  {
    id: "choke",
    lane: "core",
    title: "Choke point and change record",
    sub: "every write through one door",
    cards: [
      card("done", "Slice 1: one door for writes"),
      card("done", "Slice 2: the change record"),
      card("done", "Slice 3: notes filer through the check"),
      card("doing", "Slice 4: homelab restarts through the check"),
    ],
  },
  {
    id: "digest",
    lane: "core",
    title: "Digest from the record",
    sub: "the tell in act-then-tell",
    cards: [card("next", "Digest from the change record")],
  },
  {
    id: "undo",
    lane: "core",
    title: "Undo on notes filing",
    sub: "undo recipes and drills",
    cards: [card("next", "Undo, proven on notes filing")],
  },
  {
    id: "restarts",
    lane: "core",
    title: "Homelab restarts",
    sub: "allowlist, cooldowns",
    cards: [card("next", "Homelab restarts on the core")],
  },
  {
    id: "ability",
    lane: "core",
    title: "Ability levels",
    sub: "per-ability ladders the choke point reads",
    cards: [card("next", "Ability levels: per-ability ladders")],
  },
  {
    id: "skills",
    lane: "core",
    title: "Skills from procedures",
    sub: "SKILL.md, run through the check",
    cards: [card("next", "Skills from procedures")],
  },

  {
    id: "dispatch",
    lane: "unattended",
    title: "Dispatch unattended",
    sub: "D0 to D6 done; D7 waits on One stack",
    cards: [
      card("done", "An earlier check can neuter the config check"),
      card("next", "Run Dispatch unattended on the homelab"),
      card("next", "Bounded repair loop when a check fails"),
    ],
  },
  {
    id: "watchdog",
    lane: "unattended",
    title: "Advisor + watchdog",
    sub: "process groups, loop detection",
    cards: [
      card("next", "Worker process group watchdog"),
      card("next", "Watchdog as code rules: loop detection"),
      card("parked", "Kill switch on the console"),
    ],
  },
  {
    id: "tests",
    lane: "unattended",
    title: "Repo test suites",
    sub: "pytest in CI for every repo",
    cards: [
      card("done", "knowledge-base test suite via dispatch"),
      card("done", "Run sazed's migrations against Postgres"),
      card("next", "Test suites for every repo, run in CI"),
    ],
  },
  { id: "autopilot", lane: "unattended", title: "Autopilot", sub: "picks ready cards, emits dispatch plans", status: "blocked" },
  { id: "views", lane: "unattended", title: "Live views", sub: "streamed runs, inline PR diffs", status: "planned" },
];

const stops = drafts.map((s) => (s.cards?.length ? { ...s, links: s.cards.map((c) => c.id) } : s));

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
  map: serveMap(lanes, stops, edges),
};
