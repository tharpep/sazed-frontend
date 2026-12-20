import type { MapCard } from "@/api/plans";

import { itemId, serveMap, type DraftStop, type MockPlan } from "./model";

const card = (stage: MapCard["stage"]) => (id: string, title: string): MapCard => ({ id: itemId(id), title, stage });
const done = card("done");
const next = card("next");

const lanes = [
  { id: "here", name: "This session", sub: "board, delegation, plumbing" },
  { id: "side", name: "Parallel lane", sub: "different files" },
  { id: "other", name: "Other session", sub: "Handoff agent stack" },
];

const stops: DraftStop[] = [
  { id: "triage", lane: "here", title: "Inbox triage", sub: "23 to 0 cards", status: "done" },
  {
    id: "cards-true",
    lane: "here",
    title: "1. Cards stay true",
    sub: "all merged; branch gap open; done is your call",
    links: ["section:step-1"],
    cards: [
      done("524346d4", "Cut suggested_branch slugs to three words"),
      done("5d31685e", "branch-gate asks for the card on a feature branch"),
      done("a754edaa", "board-upkeep rule and a Resuming list"),
      card("needs_me")("00e55a28", "Drill gap: a fresh session finds the slice from the board alone"),
    ],
  },
  {
    id: "active-parked",
    lane: "here",
    title: "2. Active / Parked",
    sub: "slices 1, 2, 4, 6 live; 3, 5, 7 left",
    links: ["section:step-2"],
    cards: [
      done("9a05a113", "Tier computed in the board rollup"),
      done("e6009033", "ready on Next cards"),
      done("498482ac", "Console filter: Active and Parked"),
      done("a5d859cf", "Rule that shrinks Next"),
      card("doing")("b0540d80", "also_affects on cards"),
      next("bb65d843", "Gateway reads the tier"),
      next("40d3a89b", "Merge duplicate cards"),
    ],
  },
  {
    id: "telemetry",
    lane: "here",
    title: "4. Telemetry slice 1",
    sub: "gateway usage, request ids",
    links: ["section:step-4"],
  },
  {
    id: "debris",
    lane: "here",
    title: "5. Setup debris",
    sub: "KB fixes merged; deletions need your word",
    links: ["section:step-5"],
    cards: [
      done("5fa55997", "knowledge-base: current model id"),
      done("c2d1f94b", "knowledge-base: migration advisory lock"),
      card("needs_me")("6e1d02aa", "Delete dead deploy files and stale clones"),
    ],
  },
  {
    id: "otel",
    lane: "here",
    title: "6. OpenTelemetry traces",
    sub: "approved; backend to pick",
    links: ["section:step-6"],
  },
  {
    id: "shared-pkg",
    lane: "here",
    title: "7. Shared package, templates",
    sub: "at the next new service",
    status: "planned",
  },
  {
    id: "gemini",
    lane: "side",
    title: "3. Gemini delegate",
    sub: "probes done; S1 merged; S2 to S5 left",
    links: ["section:step-3"],
    note: "A second question waits behind this one: whether agy honors allow rules at all at its request-review level. S5 probes it before research gets a read rule.",
    cards: [
      done("7e6f4299", "S1: the run folder contract"),
      card("doing")("bb54562f", "S2: second opinion wrapper"),
      next("21a7eb3a", "S3: agent and gate"),
      next("4c1f8f91", "S4: resume"),
      next("ee63f3cf", "S5: research"),
      next("aec35f3e", "Worker adapter misreads denials"),
    ],
  },
  {
    id: "research-ab",
    lane: "side",
    title: "Research A/B",
    sub: "Sonnet vs Gemini, judged blind",
    status: "in_flight",
  },
  {
    id: "p31",
    lane: "side",
    title: "Design maps (p31)",
    sub: "S2 and S4 live; S1 mockups in review",
    links: [itemId("79b9a354")],
    cards: [next("79b9a354", "Design maps: lanes of stops on each plan")],
  },
  {
    id: "choke",
    lane: "other",
    title: "p27 choke point",
    sub: "slice 4 ready to merge",
    links: ["c0209fa4", "71b2e0c3", "8d44a1f0", "f2a9c611"].map(itemId),
    cards: [
      done("c0209fa4", "Slice 1: one door for writes"),
      done("71b2e0c3", "Slice 2: the change record"),
      done("8d44a1f0", "Slice 3: notes filer through the check"),
      card("needs_me")("f2a9c611", "Slice 4: homelab restarts through the check"),
    ],
  },
  { id: "undo", lane: "other", title: "Undo on notes filing", sub: "v7 step 2", status: "planned" },
  { id: "ability", lane: "other", title: "Ability levels", sub: "approval metrics feed it", status: "planned" },
];

const edges = [
  { from: "telemetry", to: "otel", label: "request ids" },
  { from: "gemini", to: "research-ab", label: "the delegate runs the A/B" },
  { from: "research-ab", to: "shared-pkg", label: "decides the research toolkit" },
  { from: "choke", to: "undo" },
  { from: "choke", to: "ability", label: "approval metrics" },
];

export const forwardPlan: MockPlan = {
  slug: "forward-2026-12-09",
  title: "Forward map",
  state: "active",
  version: 3,
  updated: "map updated 2h ago",
  sections: {
    "step-1": {
      title: "1. Cards stay true",
      text: "S1: suggested_branch slug cut to three words. S2: branch-gate asks for the card when a feature branch has no card id; it still never blocks. S3: board-upkeep rule and a Resuming list. S4: the p27 session splits its card into slice cards.\n\n**Done when:** a fresh session told only \"pick up the choke point work\" names the slice in flight, its branch and plan section from the board alone.",
    },
    "step-2": {
      title: "2. Active / Parked",
      text: "A tier computed in the board rollup from timestamps it already has, plus a console filter. Cards park with their project unless they relate to an active one. A rule that shrinks Next.\n\n**Done when:** the board shows active projects by default and Next gets smaller.",
    },
    "step-3": {
      title: "3. Gemini delegate",
      text: "A thin gemini subagent with profiles, starting with one read-only research or second-opinion wrapper on a local worktree. Every run writes a run folder (transcript, conversation id, usage) so a crash loses nothing and can resume.\n\n**Done when:** ten real uses with no lost runs.",
    },
    "step-4": {
      title: "4. Telemetry slice 1",
      text: "Request ids across service hops, and the gateway recording usage for every AI call.\n\n**Done when:** knowledge-base and automations calls show with tokens and cost.",
    },
    "step-5": {
      title: "5. Setup debris",
      text: "Dead deploy files in four repos, stale top-level clones, knowledge-base's old model id, the migration advisory lock knowledge-base lacks.\n\n**Done when:** those PRs merged.",
    },
    "step-6": {
      title: "6. OpenTelemetry traces",
      text: "The OpenTelemetry SDK with FastAPI, httpx and asyncpg instrumentation in sazed, api-gateway and knowledge-base, so one request is one trace across services. Builds on the request ids from step 4.\n\n**Done when:** a chat turn that calls the gateway and the knowledge base shows as one trace.",
    },
  },
  map: serveMap(lanes, stops, edges),
};
