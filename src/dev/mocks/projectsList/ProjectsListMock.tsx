import { useLayoutEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";

import type { BacklogItem } from "@/api/backlog";
import type { Project, ProjectCard } from "@/api/projects";
import { HubContent } from "@/components/shell/HubContent";
import { HubFrame } from "@/components/shell/HubFrame";
import { ProjectsPage } from "@/features/projects/ProjectsPage";
import { HistorySync } from "@/nav/history";
import { useNavStore } from "@/store/navStore";

import { DATA_SETS, mockProjects, type DataSet } from "./data";

export const MOCK_FAILS = ["refresh", "hang"] as const;

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

const never = () => new Promise<Response>(() => undefined);

function abortable(reply: Promise<Response>, signal: AbortSignal | null | undefined): Promise<Response> {
  if (!signal) return reply;
  return Promise.race([reply, new Promise<Response>((_, reject) => signal.addEventListener("abort", () => reject(signal.reason)))]);
}

function cardTitle(projects: Project[], id: string): string {
  for (const { lines } of projects) {
    const found = lines && [lines.landed, lines.half, lines.next].find((l) => l?.card_id === `item:${id}`);
    if (found) return found.text;
  }
  return "A made-up card";
}

function item(title: string, id: string): BacklogItem {
  return {
    id,
    type: "planned",
    status: "shortlisted",
    title,
    summary: "A made-up card for this mock.",
    why: "",
    repos: [],
    effort: null,
    impact: null,
    sources: [],
    source: "console",
    note: null,
    job_id: null,
    job_status: null,
    job_meta: null,
    rank: null,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
    decided_at: null,
  };
}

function card(title: string, id: string): ProjectCard {
  return {
    id: `item:${id}`,
    kind: "item",
    source: "manual",
    title,
    stage: "next",
    next: "",
    updated_at: new Date().toISOString(),
    repo: null,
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
  };
}

function createAnswers(set: DataSet, fail: string | null) {
  const projects = mockProjects(set);
  const failsAt = Date.now() + 5000;
  return (url: URL): Promise<Response> => {
    const path = decodeURIComponent(url.pathname.replace(/^\/(api|gw)(?=\/)/, "").replace(/\/$/, ""));
    if (path === "/board/projects") {
      const failing = Date.now() > failsAt;
      if (set === "loading" || (fail === "hang" && failing)) return never();
      if (set === "error" || (fail === "refresh" && failing)) return Promise.resolve(json({ detail: "offline" }, 500));
      return Promise.resolve(json({ projects }));
    }
    const map = path.match(/^\/board\/projects\/([^/]+)\/map$/);
    if (map) {
      const road = { plan: null, steps: [] };
      return Promise.resolve(json({ slug: map[1], title: "", summary: "", version: 0, saved_at: null, map: null, road, past: [], cards: [], problems: [] }));
    }
    const detail = path.match(/^\/board\/projects\/([^/]+)$/);
    const found = detail && projects.find((p) => p.slug === detail[1]);
    if (found) return Promise.resolve(json(found));
    if (path === "/backlog") return Promise.resolve(json({ items: [] }));
    if (path === "/plans") return Promise.resolve(json({ plans: [] }));
    const open = path.match(/^\/backlog\/([^/]+)$/);
    if (open) return Promise.resolve(json(item(cardTitle(projects, open[1]), open[1])));
    const board = path.match(/^\/board\/item:([^/]+)$/);
    if (board) return Promise.resolve(json(card(cardTitle(projects, board[1]), board[1])));
    return Promise.resolve(json({ detail: "not mocked" }, 404));
  };
}

function Views() {
  const hub = useNavStore((s) => s.hub);
  const view = useNavStore((s) => s.view[s.hub]);
  const retaps = useNavStore((s) => s.retaps);
  return (
    <HubContent key={`${hub}:${view}:${retaps}`} scrollKey={`${hub}:${view}`}>
      {hub === "work" && view === "projects" ? <ProjectsPage /> : <p className="p-4 text-body text-ink-2">Another view</p>}
    </HubContent>
  );
}

export function ProjectsListMock() {
  const [search] = useSearchParams();
  const set = DATA_SETS.find((s) => s === search.get("data")) ?? "real";
  const fail = MOCK_FAILS.find((f) => f === search.get("fail")) ?? null;
  const [ready, setReady] = useState(false);
  useLayoutEffect(() => {
    const original = window.fetch;
    const answer = createAnswers(set, fail);
    window.fetch = async (input, init) => {
      const raw = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
      const url = new URL(raw, window.location.href);
      return /^\/(src|node_modules|@)/.test(url.pathname) ? original(input, init) : abortable(answer(url), init?.signal);
    };
    const nav = useNavStore.getState();
    useNavStore.setState({ hub: "work", view: { ...nav.view, work: "projects" }, open: {}, read: {}, sheet: {}, scroll: {} });
    setReady(true);
    return () => {
      window.fetch = original;
      setReady(false);
    };
  }, [set, fail]);
  if (!ready) return null;
  return (
    <HubFrame>
      <Views />
      <HistorySync />
    </HubFrame>
  );
}
