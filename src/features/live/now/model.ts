import type { LiveNeed, LiveNeedKind, LiveOpenUnit, LivePayload } from "@/api/live";
import type { WaitKind } from "@/api/projects";
import { waitWords } from "@/features/projects/waits";

import { actReader, shownNeeds } from "../acts";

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

function nameOf(need: LiveNeed): string {
  if (need.kind === "plan") return need.short ?? need.title;
  if (need.kind === "card") return need.source_short ?? need.source;
  return need.title;
}

export function waitsOf(payload: LivePayload): Wait[] {
  const needs = shownNeeds(payload);
  const read = actReader(needs);
  return [...needs].sort((a, b) => Number(b.blocking) - Number(a.blocking)).map((need) => {
    const act = read(need);
    const ref = Object.values(need.ref).filter(Boolean).join("/") || `${need.source}/${need.title}`;
    return {
      key: `${need.kind}:${need.project ?? ""}:${ref}`,
      need,
      act,
      name: nameOf(need),
      todo: OTHER_TODO[need.kind] ?? waitWords({ kind: act ?? "", text: need.title }),
    };
  });
}

export const isPlan = (wait: Wait) => wait.act === "plan";
export const stops = (wait: Wait) => wait.need.blocking;
export const isIdle = (unit: LiveOpenUnit) => unit.state === "your_turn";

export function framesOf(payload: LivePayload, waits: Wait[]): ProjectFrame[] {
  const projects = new Map(payload.projects.map((p, rank) => [p.slug, { ...p, rank }]));
  const frames = new Map<string, ProjectFrame>();
  const frameOf = (slug: string) => {
    const title = projects.get(slug)?.title ?? (slug || "Not on a project");
    const found = frames.get(slug) ?? { slug, title, boxes: [], waits: [], units: [] };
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
  const group = (f: ProjectFrame) => (f.slug === NOWHERE ? 2 : f.waits.length || f.units.some((u) => u.state === "needs_you") ? 0 : 1);
  return [...frames.values()].sort((a, b) => group(a) - group(b) || rank(a) - rank(b) || a.title.localeCompare(b.title));
}

export const quietProjects = (payload: LivePayload, frames: ProjectFrame[]) =>
  payload.projects.filter((p) => !frames.some((f) => f.slug === p.slug)).map((p) => p.title);
