import type { LiveNeed, LiveOpenUnit, LivePayload } from "@/api/live";

export interface Place {
  slug: string;
  title: string;
  part: { id: string; name: string; n: number } | null;
}

export type NowNeed = LiveNeed & { place?: Place | null; short?: string; source_short?: string };
export type NowUnit = LiveOpenUnit & { place?: Place | null };
export type NowPayload = Omit<LivePayload, "needs_you" | "open"> & { needs_you: NowNeed[]; open: NowUnit[] };

export type WaitKind = "answer" | "merge" | "plan" | "other";

export interface Wait {
  key: string;
  kind: WaitKind;
  text: string;
  leads: string;
  need: NowNeed;
}

export interface PartBox {
  id: string;
  name: string;
  n: number;
  waits: Wait[];
}

export interface ProjectFrame {
  slug: string;
  title: string;
  boxes: PartBox[];
  loose: Wait[];
  waits: Wait[];
  units: NowUnit[];
}

export const NOWHERE = "nowhere";

const MERGE = "Ready to merge";

function words(need: NowNeed): Pick<Wait, "kind" | "text" | "leads"> {
  switch (need.kind) {
    case "plan":
      return { kind: "plan", text: need.short ?? need.title, leads: "Plan to approve" };
    case "card": {
      const kind = need.title === MERGE ? "merge" : need.blocking ? "answer" : "other";
      return { kind, text: need.source_short ?? need.source, leads: need.title };
    }
    case "job":
    case "question":
      return { kind: "answer", text: need.title, leads: "Answer its question" };
    case "held":
      return { kind: "answer", text: need.title, leads: "Allow it or not, on Home" };
    case "dispatch":
      return { kind: "answer", text: need.title, leads: "Open the stopped run" };
    case "confirmations":
      return { kind: "other", text: need.title, leads: "Open the chat" };
  }
}

const refKey = (need: NowNeed) => Object.values(need.ref).filter(Boolean).join("/") || need.title;

export function waitsOf(payload: NowPayload): Wait[] {
  return payload.needs_you
    .filter((need) => need.kind !== "question" || payload.degraded.includes("open_sessions"))
    .map((need) => ({ key: `${need.kind}:${refKey(need)}`, need, ...words(need) }));
}

export const isIdle = (unit: NowUnit) => unit.state === "your_turn";

const answersFirst = (a: Wait, b: Wait) => Number(b.kind === "answer") - Number(a.kind === "answer");

export function framesOf(payload: NowPayload): ProjectFrame[] {
  const frames = new Map<string, ProjectFrame>();
  const frame = (place: Place | null | undefined) => {
    const slug = place?.slug ?? NOWHERE;
    const found = frames.get(slug) ?? { slug, title: place?.title ?? "Not on a project", boxes: [], loose: [], waits: [], units: [] };
    frames.set(slug, found);
    return found;
  };
  for (const wait of waitsOf(payload)) {
    const { place } = wait.need;
    const on = frame(place);
    on.waits.push(wait);
    if (!place?.part) {
      on.loose.push(wait);
      continue;
    }
    const { part } = place;
    let box = on.boxes.find((b) => b.id === part.id);
    if (!box) on.boxes.push((box = { ...part, waits: [] }));
    box.waits.push(wait);
  }
  for (const unit of payload.open) if (!isIdle(unit)) frame(unit.place).units.push(unit);

  const rank = new Map(payload.projects.map((p, i) => [p.slug, i]));
  const last = payload.projects.length;
  const group = (f: ProjectFrame) => (f.slug === NOWHERE ? 2 : f.waits.length || f.units.some((u) => u.state === "needs_you") ? 0 : 1);
  for (const f of frames.values()) {
    f.boxes.sort((a, b) => a.n - b.n);
    f.loose.sort(answersFirst);
    for (const box of f.boxes) box.waits.sort(answersFirst);
  }
  return [...frames.values()].sort(
    (a, b) => group(a) - group(b) || (rank.get(a.slug) ?? last) - (rank.get(b.slug) ?? last) || a.title.localeCompare(b.title)
  );
}

export const quietProjects = (payload: NowPayload, frames: ProjectFrame[]) =>
  payload.projects.filter((p) => !frames.some((f) => f.slug === p.slug)).map((p) => p.title);
