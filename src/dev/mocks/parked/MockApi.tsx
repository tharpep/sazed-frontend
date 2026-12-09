import { useLayoutEffect, useState, type ReactNode } from "react";

import type { ItemsByView } from "@/store/navStore";
import { useNavStore } from "@/store/navStore";

import { mockBoard, mockItems, mockProjectDetail, mockProjectList, type BoardShape, type ProjectMix } from "./fixtures";

export interface MockSetup {
  parked?: ProjectMix;
  board?: BoardShape;
  open?: ItemsByView;
}

const STAGE_KEY = "sazed-board-stage";

function answer(setup: Required<Pick<MockSetup, "parked" | "board">>, url: URL): unknown {
  const path = url.pathname.replace(/^\/api(?=\/)/, "").replace(/\/$/, "");
  if (path === "/board") return mockBoard(setup.board);
  if (path === "/board/projects") return { projects: mockProjectList(setup.parked) };
  const project = path.match(/^\/board\/projects\/([^/]+)$/);
  if (project) return mockProjectDetail(project[1]) ?? undefined;
  if (path === "/backlog") return { items: url.searchParams.get("view") === "open" ? mockItems(setup.board) : [] };
  const item = path.match(/^\/backlog\/([^/]+)$/);
  if (item) return mockItems(setup.board).find((i) => i.id === item[1]);
  return undefined;
}

function install(setup: MockSetup): () => void {
  const original = window.fetch;
  const resolved = { parked: setup.parked ?? "some", board: setup.board ?? "mixed" };
  const patch: typeof window.fetch = async (input, init) => {
    const raw = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
    const url = new URL(raw, window.location.href);
    if (/^\/(src|node_modules|@)/.test(url.pathname)) return original(input, init);
    const body = answer(resolved, url);
    return new Response(JSON.stringify(body ?? { detail: "not mocked" }), {
      status: body === undefined ? 404 : 200,
      headers: { "Content-Type": "application/json" },
    });
  };
  window.fetch = patch;
  return () => {
    if (window.fetch === patch) window.fetch = original;
  };
}

export function MockApi({ setup, children }: { setup: MockSetup; children: ReactNode }) {
  const [installed, setInstalled] = useState(false);
  useLayoutEffect(() => {
    useNavStore.setState({ open: setup.open ?? {}, sheet: {} });
    sessionStorage.setItem(STAGE_KEY, "next");
    const restore = install(setup);
    setInstalled(true);
    return () => {
      restore();
      setInstalled(false);
    };
  }, [setup]);
  return installed ? children : null;
}
