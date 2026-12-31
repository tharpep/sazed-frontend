import type { LiveNeed, LiveNeedKind, LiveOpenUnit, LivePayload, LiveProject } from "@/api/live";
import type { WaitKind } from "@/api/projects";
import { waitWords } from "@/features/projects/waits";

import { actCounts, actReader } from "../acts";

export interface Wait {
  key: string;
  need: LiveNeed;
  act: WaitKind | null;
  name: string;
  todo: string;
}

export interface PartBox {
  id: string;
  name: string;
  waits: Wait[];
}

export interface ProjectFrame {
  slug: string;
  title: string;
  boxes: PartBox[];
  waits: Wait[];
  units: LiveOpenUnit[];
}

export const NOWHERE = "";
export const LOOSE = "";

const OTHER_TODO: Partial<Record<LiveNeedKind, string>> = {
  question: "Answer its question",
  job: "Answer its question",
  held: "Allow it or not, on Home",
  dispatch: "Open the stopped run",
  confirmations: "Open the chat",
};

function nameOf(need: LiveNeed, act: WaitKind | null): string {
  if (need.kind === "plan") return need.short ?? need.title;
  if (need.kind !== "card") return need.title;
  return need.source_short ?? (act === "hand" ? "Things only you can do" : need.source);
}

export function titleOf(projects: readonly LiveProject[], slug: string): string {
  const named = projects.find((p) => p.slug === slug)?.title;
  if (named) return named;
  const words = slug.replace(/[-_]+/g, " ");
  return words ? words.charAt(0).toUpperCase() + words.slice(1) : "Not on a project";
}

export function waitsOf(payload: LivePayload): Wait[] {
  const unlisted = payload.degraded.includes("open_sessions");
  const asking = new Set(payload.open.filter((u) => u.kind === "session" && u.state === "needs_you").map((u) => u.id));
  const needs = payload.needs_you.filter((need) => need.kind !== "question" || (unlisted && !asking.has(need.ref.session_id ?? "")));
  const read = actReader(needs);
  return [...needs].sort((a, b) => Number(b.blocking) - Number(a.blocking)).map((need) => {
    const act = read(need);
    const ref = Object.values(need.ref).filter(Boolean).join("/") || `${need.source}/${need.title}`;
    return {
      key: `${need.kind}:${need.project ?? ""}:${ref}`,
      need,
      act,
      name: nameOf(need, act),
      todo: OTHER_TODO[need.kind] ?? waitWords({ kind: act ?? "", text: act === "say" ? need.title : null, look: need.look }),
    };
  });
}

export const isPlan = (wait: Wait) => wait.act === "plan";
export const stops = (wait: Wait) => wait.need.blocking;
export const isIdle = (unit: LiveOpenUnit) => unit.state === "your_turn";

export interface Pill {
  id: string;
  label: string;
  waits: Wait[];
}

export function pillsOf(waits: Wait[]): Pill[] {
  const pills: Pill[] = actCounts(waits.map((w) => w.need)).map(({ act, label, rows }) => ({
    id: act,
    label,
    waits: waits.filter((w) => rows.includes(w.need)),
  }));
  const rest = waits.filter((w) => !stops(w) && !pills.some((p) => p.waits.includes(w)));
  const confirm = rest.filter((w) => w.need.kind === "confirmations");
  const more = rest.filter((w) => w.need.kind !== "confirmations");
  if (confirm.length) pills.push({ id: "confirm", label: `${confirm.length} to confirm`, waits: confirm });
  if (more.length) pills.push({ id: "more", label: `${more.length} more`, waits: more });
  return pills;
}

export function framesOf(payload: LivePayload, waits: Wait[], isLost: (unit: LiveOpenUnit) => boolean): ProjectFrame[] {
  const projects = new Map(payload.projects.map((p, rank) => [p.slug, { ...p, rank }]));
  const frames = new Map<string, ProjectFrame>();
  const frameOf = (slug: string) => {
    const found = frames.get(slug) ?? { slug, title: titleOf(payload.projects, slug), boxes: [], waits: [], units: [] };
    frames.set(slug, found);
    return found;
  };
  for (const wait of waits) {
    const frame = frameOf(wait.need.project ?? NOWHERE);
    frame.waits.push(wait);
    const part = projects.get(frame.slug)?.parts?.find((p) => p.id === wait.need.part);
    const id = part?.id ?? LOOSE;
    let box = frame.boxes.find((b) => b.id === id);
    if (!box) frame.boxes.push((box = { id, name: part?.name ?? "On no part yet", waits: [] }));
    box.waits.push(wait);
  }
  for (const unit of payload.open) if (!isIdle(unit)) frameOf(unit.project ?? NOWHERE).units.push(unit);

  for (const frame of frames.values()) {
    const order = projects.get(frame.slug)?.parts?.map((p) => p.id) ?? [];
    const at = (box: PartBox) => (box.id === LOOSE ? order.length : order.indexOf(box.id));
    frame.boxes.sort((a, b) => at(a) - at(b));
  }
  const rank = (f: ProjectFrame) => projects.get(f.slug)?.rank ?? payload.projects.length;
  const asks = (u: LiveOpenUnit) => u.state === "needs_you" && !isLost(u);
  const group = (f: ProjectFrame) => (f.slug === NOWHERE ? 2 : f.waits.length || f.units.some(asks) ? 0 : 1);
  return [...frames.values()].sort((a, b) => group(a) - group(b) || rank(a) - rank(b) || a.title.localeCompare(b.title));
}

export const quietProjects = (payload: LivePayload, frames: ProjectFrame[]) =>
  payload.projects.filter((p) => !frames.some((f) => f.slug === p.slug)).map((p) => p.title);
