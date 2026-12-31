import type { MergeRefusal, MergeView } from "@/api/merging";

export type Press =
  | "idle"
  | "asked"
  | "merging"
  | "looking"
  | "undoAsked"
  | "undoing"
  | "noteAsked"
  | "noting"
  | "unnoting";

export type Outcome =
  | { kind: "changed"; overtaken: boolean }
  | { kind: "lost" }
  | { kind: "offline"; answering: boolean }
  | { kind: "unknown" }
  | { kind: "blocked" }
  | { kind: "undoFailed"; reason: string | null }
  | { kind: "noteFailed" };

export interface Flow {
  view: MergeView | null;
  readAt: number | null;
  failed: boolean;
  press: Press;
  sent: string | null;
  told: boolean;
  outcome: Outcome | null;
  changed: { fresh: string[]; reviewStale: boolean } | null;
  noted: string | null;
}

export type FlowEvent =
  | { type: "read"; view: MergeView; at: number }
  | { type: "readFailed" }
  | { type: "ask" }
  | { type: "notYet" }
  | { type: "merge"; head: string }
  | { type: "merged"; view: MergeView; at: number }
  | { type: "mergeFailed"; refusal: MergeRefusal | null; at: number }
  | { type: "looked"; view: MergeView | null; at: number }
  | { type: "askUndo" }
  | { type: "undo" }
  | { type: "undone"; card: string }
  | { type: "undoFailed"; reason: string | null }
  | { type: "askNote" }
  | { type: "note" }
  | { type: "noted" }
  | { type: "noteFailed" }
  | { type: "unnote" }
  | { type: "unnoted" }
  | { type: "unnoteFailed" }
  | { type: "leave" };

export type Phase =
  | "loading"
  | "failed"
  | "ready"
  | "running"
  | "draft"
  | "closed"
  | "failing"
  | "conflict"
  | "disputed"
  | "refused"
  | "asked"
  | "merging"
  | "looking"
  | "unknown"
  | "offline"
  | "waiting"
  | "live"
  | "stuck"
  | "merged"
  | "undoAsked"
  | "undoing"
  | "noteAsked"
  | "noting"
  | "noted";

export const FRESH: Flow = {
  view: null,
  readAt: null,
  failed: false,
  press: "idle",
  sent: null,
  told: false,
  outcome: null,
  changed: null,
  noted: null,
};

export const BUSY: ReadonlySet<Press> = new Set<Press>(["merging", "looking", "undoing", "noting", "unnoting"]);

const LIVE_EVERY_MS = 5_000;
const CHECKS_EVERY_MS = 15_000;

export const canMerge = (view: MergeView) => view.state === "open" && view.can_merge && !view.blocked && !view.refused;

const moved = (flow: Flow, view: MergeView) => !!flow.view && view.state !== "merged" && flow.view.head_sha !== view.head_sha;

function changedBy(flow: Flow, view: MergeView): NonNullable<Flow["changed"]> {
  const before = flow.view!;
  const known = new Set(before.changes);
  const added = view.changes.filter((text) => !known.has(text));
  const kept = (flow.changed?.fresh ?? []).filter((text) => view.changes.includes(text));
  const reviewStale = !!view.review && before.review?.by === view.review.by && before.review.verdict === view.review.verdict;
  return { fresh: [...new Set([...kept, ...added])], reviewStale };
}

function read(flow: Flow, view: MergeView, at: number): Flow {
  const held = flow.view;
  if (held && held.card_id !== view.card_id) return flow;
  if (held?.state === "merged" && view.state !== "merged") return flow.failed ? { ...flow, failed: false } : flow;
  const next: Flow = { ...flow, view, readAt: at, failed: false };
  if (flow.press === "merging" || flow.press === "looking") return view.state === "merged" ? next : flow;
  const kind = flow.outcome?.kind;
  if (view.state === "merged") {
    if (flow.press === "asked" || flow.press === "noteAsked") next.press = "idle";
    if (kind === "unknown" || kind === "offline") next.outcome = { kind: "lost" };
    else if (kind !== "lost" && kind !== "undoFailed") next.outcome = null;
    return next;
  }
  if (moved(flow, view)) {
    if (flow.press === "asked" || flow.press === "noteAsked") next.press = "idle";
    return { ...next, outcome: { kind: "changed", overtaken: false }, changed: changedBy(flow, view) };
  }
  if (kind === "unknown") next.outcome = { kind: "offline", answering: true };
  if (kind === "blocked" && view.can_merge) next.outcome = null;
  if (flow.press === "asked" && !canMerge(view)) next.press = "idle";
  return next;
}

function mergeFailed(flow: Flow, refusal: MergeRefusal | null, at: number): Flow {
  if (!refusal || refusal.code === "not_merged" || refusal.code === "unknown")
    return { ...flow, press: "looking", told: refusal?.code === "not_merged" };
  const view = refusal.code === "refused" ? { ...refusal.view, refused: refusal.view.refused ?? refusal.reason } : refusal.view;
  const next: Flow = { ...flow, press: "idle", view, readAt: at, failed: false, outcome: null };
  if (view.state === "merged") return next;
  if (moved(flow, view)) return { ...next, outcome: { kind: "changed", overtaken: true }, changed: changedBy(flow, view) };
  return refusal.code === "refused" ? next : { ...next, outcome: { kind: "blocked" } };
}

function looked(flow: Flow, found: MergeView | null, at: number): Flow {
  const view = flow.view?.state === "merged" ? flow.view : found;
  if (!view)return { ...flow, press: "idle", outcome: flow.told ? { kind: "offline", answering: false } : { kind: "unknown" } };
  const next: Flow = { ...flow, press: "idle", view, readAt: at, failed: false };
  if (view.state === "merged") return { ...next, outcome: { kind: "lost" } };
  if (moved(flow, view)) return { ...next, outcome: { kind: "changed", overtaken: true }, changed: changedBy(flow, view) };
  return { ...next, outcome: { kind: "offline", answering: true } };
}

export function flowReducer(flow: Flow, event: FlowEvent): Flow {
  const { view, press } = flow;
  switch (event.type) {
    case "read":
      return read(flow, event.view, event.at);
    case "readFailed":
      return flow.failed ? flow : { ...flow, failed: true };
    case "ask":
      if (press !== "idle" || !view || !canMerge(view) || flow.outcome?.kind === "unknown") return flow;
      return { ...flow, press: "asked" };
    case "notYet":
      if (press !== "asked" && press !== "undoAsked" && press !== "noteAsked") return flow;
      return { ...flow, press: "idle", outcome: press === "asked" ? flow.outcome : null };
    case "merge": {
      const again = press === "idle" && flow.outcome?.kind === "offline";
      if ((press !== "asked" && !again) || !view || !canMerge(view) || event.head !== view.head_sha) return flow;
      return { ...flow, press: "merging", sent: event.head, told: false, outcome: null };
    }
    case "merged":
      if (press !== "merging") return flow;
      if (event.view.state !== "merged") return { ...flow, press: "looking" };
      return { ...flow, press: "idle", view: event.view, readAt: event.at, failed: false, outcome: null };
    case "mergeFailed":
      return press === "merging" ? mergeFailed(flow, event.refusal, event.at) : flow;
    case "looked":
      return press === "looking" ? looked(flow, event.view, event.at) : flow;
    case "askUndo":
      if (press !== "idle" || view?.state !== "merged" || view.undo || view.undoes) return flow;
      return { ...flow, press: "undoAsked", outcome: null };
    case "undo":
      return press === "undoAsked" ? { ...flow, press: "undoing", outcome: null } : flow;
    case "undone":
      return press === "undoing" && view ? { ...flow, press: "idle", view: { ...view, undo: event.card } } : flow;
    case "undoFailed":
      return press === "undoing" ? { ...flow, press: "undoAsked", outcome: { kind: "undoFailed", reason: event.reason } } : flow;
    case "askNote":
      return press === "idle" && view?.project ? { ...flow, press: "noteAsked", outcome: null } : flow;
    case "note":
      return press === "noteAsked" ? { ...flow, press: "noting", outcome: null } : flow;
    case "noted":
      return press === "noting" && view ? { ...flow, press: "idle", noted: view.head_sha } : flow;
    case "noteFailed":
      return press === "noting" ? { ...flow, press: "noteAsked", outcome: { kind: "noteFailed" } } : flow;
    case "unnote":
      return press === "idle" && flow.noted ? { ...flow, press: "unnoting", outcome: null } : flow;
    case "unnoted":
      return press === "unnoting" ? { ...flow, press: "idle", noted: null } : flow;
    case "unnoteFailed":
      return press === "unnoting" ? { ...flow, press: "idle", outcome: { kind: "noteFailed" } } : flow;
    case "leave":
      if (BUSY.has(press)) return flow;
      return flow.noted ? { ...FRESH, noted: flow.noted } : FRESH;
  }
}

const BLOCKED_PHASE: Record<string, Phase> = {
  failing: "failing",
  conflict: "conflict",
  changes_requested: "disputed",
  running: "running",
  draft: "draft",
  closed: "closed",
};

const LIVE_PHASE: Record<string, Phase> = { waiting: "waiting", live: "live", failed: "stuck", none: "merged" };

export function phaseOf({ view, failed, press, outcome, noted }: Flow): Phase {
  if (!view) return failed ? "failed" : "loading";
  if (view.state === "merged") {
    if (press === "undoAsked" || press === "undoing") return press;
    return LIVE_PHASE[view.live?.state ?? "waiting"] ?? "waiting";
  }
  if (press === "merging" || press === "looking" || press === "noteAsked" || press === "noting") return press;
  if (press === "unnoting" || noted === view.head_sha) return "noted";
  if (outcome?.kind === "unknown") return "unknown";
  if (view.state === "closed" || view.state === "draft") return view.state;
  if (view.refused) return "refused";
  if (view.blocked) return BLOCKED_PHASE[view.blocked] ?? "ready";
  if (press === "asked" && view.can_merge) return "asked";
  return outcome?.kind === "offline" && view.can_merge ? "offline" : "ready";
}

export function pollEvery({ view, press }: Flow): number | null {
  if (!view || BUSY.has(press)) return null;
  if (view.state === "merged") return !view.live || view.live.state === "waiting" ? LIVE_EVERY_MS : null;
  if (view.state === "closed") return null;
  return view.checks.state === "running" || view.blocked === "running" ? CHECKS_EVERY_MS : null;
}
