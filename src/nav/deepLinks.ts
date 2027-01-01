import { SUB_CHOICES, isSub, type ItemRef, type SubKey } from "@/store/navStore";
import { isHub, isView, type HubId, type NavTarget } from "./hubViews";

export type DeepLink = NavTarget & { items?: ItemRef[]; sub?: { key: SubKey; value: string } };

export { OPEN_KINDS, parseOpenLink, type OpenKind } from "./openRef";

const NOTE_PATH = /^(?!.*\.\.)(inbox|notes)\/.+\.md$/;

/** The note in `?open=note:<path>`, the form the PC app's "Saved to Notes" message links to, or null. */
export function parseNoteLink(search: string): string | null {
  const raw = new URLSearchParams(search).get("open");
  const path = raw?.startsWith("note:") ? raw.slice("note:".length) : "";
  return NOTE_PATH.test(path) ? path : null;
}

const LEGACY_PAGES = new Map<string, NavTarget>(Object.entries({
  backlog: { hub: "work", view: "board" },
  projects: { hub: "work", view: "projects" },
  plans: { hub: "work", view: "plans" },
  profiles: { hub: "agents", view: "profiles" },
  automations: { hub: "agents", view: "automations" },
  homelab: { hub: "system", view: "homelab" },
  activity: { hub: "system", view: "activity" },
  "claude-usage": { hub: "system", view: "usage" },
  kb: { hub: "library", view: "knowledge" },
  journal: { hub: "library", view: "journal" },
} satisfies Record<string, NavTarget>));

const HOME: DeepLink = { hub: "home" };

const HOMELAB_MAP = { hub: "system", view: "homelab", sub: { key: "system:homelab", value: "map" } } as const;

const MOVED_PAGES = new Map<string, DeepLink>(Object.entries({
  "system.homelab.storage": { ...HOMELAB_MAP, items: [{ kind: "service", id: "proxmox" }] },
  "system.homelab.links": HOMELAB_MAP,
} satisfies Record<string, DeepLink>));

function positiveInt(raw: string | null): number | undefined {
  const n = Number(raw);
  return raw && Number.isInteger(n) && n > 0 ? n : undefined;
}

function legacyItem(page: string, params: URLSearchParams): DeepLink | null {
  const value = (key: string) => params.get(key) || null;
  const item = value("item");
  const project = value("project");
  const profile = value("profile");
  const plan = value("plan");
  const dispatch = value("dispatch");
  if (page === "backlog" && item) return { hub: "work", view: "board", items: [{ kind: "backlog", id: item }] };
  if (page === "projects" && project)
    return { hub: "work", view: "projects", items: [{ kind: "project", id: project }] };
  if (page === "profiles" && profile)
    return { hub: "agents", view: "profiles", items: [{ kind: "profile", id: profile }] };
  if (page !== "plans" || (!plan && !dispatch)) return null;
  const version = positiveInt(params.get("version"));
  const items: ItemRef[] = [];
  if (plan) items.push({ kind: "plan", id: plan, ...(version && { version }) });
  if (dispatch) items.push({ kind: "dispatch", id: dispatch });
  return dispatch ? { hub: "agents", view: "runs", items } : { hub: "work", view: "plans", items };
}

export function itemLink(ref: ItemRef): string | null {
  if (ref.kind === "job") return `/?${new URLSearchParams({ open: `job:${ref.id}` })}`;
  const key = { backlog: ["backlog", "item"], project: ["projects", "project"], plan: ["plans", "plan"] }[ref.kind as string];
  if (!key) return null;
  return `/?${new URLSearchParams({ page: key[0], [key[1]]: ref.id })}`;
}

export function pageLink(hub: HubId, view: string): string {
  return `/?${new URLSearchParams({ page: `${hub}.${view}` })}`;
}

export function parseDeepLink(search: string): DeepLink | null {
  const params = new URLSearchParams(search);
  const page = params.get("page");
  if (!page) return null;
  const legacy = LEGACY_PAGES.get(page);
  if (legacy) return legacyItem(page, params) ?? legacy;
  const moved = MOVED_PAGES.get(page);
  if (moved) return moved;
  const [hub, view, sub, ...rest] = page.split(".");
  if (rest.length || !isHub(hub)) return HOME;
  if (view === undefined) return { hub } as DeepLink;
  if (!isView(hub, view)) return HOME;
  if (sub === undefined) return { hub, view } as DeepLink;
  const key = `${hub}:${view}`;
  if (!Object.prototype.hasOwnProperty.call(SUB_CHOICES, key) || !isSub(key as SubKey, sub)) return HOME;
  return { hub, view, sub: { key: key as SubKey, value: sub } } as DeepLink;
}
