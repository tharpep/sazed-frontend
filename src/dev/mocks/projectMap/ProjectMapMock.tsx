import { useLayoutEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";

import type { BacklogItem } from "@/api/backlog";
import type { Moved, ProjectMap } from "@/api/projectMap";
import type { Project } from "@/api/projects";
import { HubContent } from "@/components/shell/HubContent";
import { HubFrame } from "@/components/shell/HubFrame";
import { ProjectsPage } from "@/features/projects/ProjectsPage";
import { screenOf, useNavStore } from "@/store/navStore";

import { DATA_SETS, PICTURE_SVG, projectMap, type DataSet } from "./data";
import type { SayServer } from "./say/server";

export const MOCK_FAILS = ["refresh"] as const;

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

export interface Visit {
  map: () => ProjectMap;
  look: (opened?: string) => Moved | null;
  left: () => void;
}

function project({ slug, title, summary, road }: ProjectMap): Project {
  const none = { done: 0, in_flight: 0, needs_me: 0, next: 0 };
  return {
    id: "p-fernway",
    slug,
    title,
    summary,
    state: "active",
    rank: 1,
    repos: [],
    plan: road.plan,
    latest_update: null,
    latest_update_at: null,
    updated_at: new Date().toISOString(),
    headline: "",
    progress: { ...none, total: 0 },
    bar: none,
    steps_done: 0,
    steps_total: road.steps.length,
    current: null,
    workstreams: road.steps.map((s) => ({
      id: s.id,
      title: s.title,
      summary: s.sub,
      position: s.n,
      state: "open",
      status: s.status,
      depends_on: s.waits_for,
      progress: { ...none, total: s.total },
      bar: none,
      cards: [],
    })),
  };
}

function item(map: ProjectMap, id: string): BacklogItem | undefined {
  const found = map.cards.find((c) => c.id === `item:${id}`);
  if (!found) return undefined;
  return {
    id,
    type: "planned",
    status: found.status === "done" ? "done" : "shortlisted",
    title: found.title,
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

function createAnswers(set: DataSet, fail: string | null, read: () => ProjectMap, visit?: Visit, said?: SayServer) {
  let reads = 0;
  return (url: URL, init?: RequestInit): Promise<Response> => {
    const path = url.pathname.replace(/^\/(api|gw)(?=\/)/, "").replace(/\/$/, "");
    const comment = said?.answer(path, init);
    if (comment) return Promise.resolve(comment);
    if (/^\/board\/projects\/[^/]+\/map$/.test(path)) {
      if (set === "loading") return new Promise(() => undefined);
      if (set === "error" || (fail === "refresh" && reads++ > 0)) return Promise.resolve(json({ detail: "offline" }, 500));
      return Promise.resolve(json(read()));
    }
    if (visit && path.endsWith("/look")) {
      const { opened } = JSON.parse(String(init?.body)) as { opened?: string };
      return Promise.resolve(json({ moved: visit.look(opened) }));
    }
    if (visit && path === "/board/projects") {
      visit.left();
      return Promise.resolve(json({ projects: [project(read())] }));
    }
    if (/^\/board\/projects\/[^/]+$/.test(path)) return Promise.resolve(json(project(read())));
    if (path === "/backlog") return Promise.resolve(json({ items: [] }));
    const card = path.match(/^\/backlog\/([^/]+)$/);
    const found = card && item(read(), decodeURIComponent(card[1]));
    return Promise.resolve(found ? json(found) : json({ detail: "not mocked" }, 404));
  };
}

function drawPicture(): () => void {
  const attribute = HTMLImageElement.prototype.setAttribute;
  const property = Object.getOwnPropertyDescriptor(HTMLImageElement.prototype, "src")!;
  const swap = (value: string) =>
    value.includes("/vault/attachment") ? `data:image/svg+xml,${encodeURIComponent(PICTURE_SVG)}` : value;
  HTMLImageElement.prototype.setAttribute = function (this: HTMLImageElement, name: string, value: string) {
    attribute.call(this, name, name === "src" ? swap(value) : value);
  };
  Object.defineProperty(HTMLImageElement.prototype, "src", {
    ...property,
    set(this: HTMLImageElement, value: string) {
      property.set!.call(this, swap(value));
    },
  });
  return () => {
    HTMLImageElement.prototype.setAttribute = attribute;
    Object.defineProperty(HTMLImageElement.prototype, "src", property);
  };
}

interface ProjectMapMockProps {
  visit?: Visit;
  said?: SayServer;
  panel?: string | null;
}

export function ProjectMapMock({ visit, said, panel }: ProjectMapMockProps) {
  const [search] = useSearchParams();
  const set = said ? "real" : (DATA_SETS.find((s) => s === search.get("data")) ?? "real");
  const fail = MOCK_FAILS.find((f) => f === search.get("fail")) ?? null;
  const [ready, setReady] = useState(false);
  useLayoutEffect(() => {
    const original = window.fetch;
    const answer = createAnswers(set, fail, visit?.map ?? said?.map ?? (() => projectMap(set)), visit, said);
    window.fetch = async (input, init) => {
      const raw = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
      const url = new URL(raw, window.location.href);
      return /^\/(src|node_modules|@)/.test(url.pathname) ? original(input, init) : answer(url, init);
    };
    const restorePicture = drawPicture();
    const nav = useNavStore.getState();
    useNavStore.setState({
      hub: "work",
      view: { ...nav.view, work: "projects" },
      open: { "work:projects": { kind: "project", id: "fernway" } },
      read: {},
      sheet: {},
    });
    if (panel) useNavStore.setState((s) => ({ panel: { on: screenOf(s), trail: [panel] } }));
    setReady(true);
    return () => {
      window.fetch = original;
      restorePicture();
      setReady(false);
    };
  }, [set, fail, visit, said, panel]);
  if (!ready) return null;
  return (
    <HubFrame>
      <HubContent scrollKey={null}>
        <ProjectsPage />
      </HubContent>
    </HubFrame>
  );
}
