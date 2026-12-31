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
  pressedAt: number | null;
  heardAt: number;
  triedAt: number;
  followEnded: boolean;
  outcome: Outcome | null;
  changed: { fresh: string[]; reviewStale: boolean } | null;
  noted: string | null;
}

export type FlowEvent =
  | { type: "read"; view: MergeView; at: number }
  | { type: "readFailed"; at: number }
  | { type: "followed"; live: MergeView["live"]; undo: string | null; at: number }
  | { type: "ask" }
  | { type: "notYet" }
  | { type: "merge"; head: string; at: number }
  | { type: "woke"; at: number }
  | { type: "look"; at: number }
  | { type: "followEnded" }
  | { type: "merged"; view: MergeView; at: number }
  | { type: "mergeFailed"; refusal: MergeRefusal | null; at: number }
  | { type: "askUndo" }
  | { type: "undo" }
  | { type: "undone"; card: string }
  | { type: "undoFailed"; reason: string | null }
  | { type: "askNote" }
  | { type: "note" }
  | { type: "noted"; about: string }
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
  pressedAt: null,
  heardAt: 0,
  triedAt: 0,
  followEnded: false,
  outcome: null,
  changed: null,
  noted: null,
};

export const BUSY: ReadonlySet<Press> = new Set<Press>(["merging", "looking", "undoing", "noting", "unnoting"]);

export const LOOK_EVERY_MS = 5_000;
export const LOOK_LIMIT_MS = 90_000;
export const LIVE_EVERY_MS = 10_000;
export const CHECKS_EVERY_MS = 15_000;
export const SETTLE_MS = 20_000;
export const TRY_GAP_MS = 30_000;
export const SERVER_FOLLOWS_MS = 7 * 24 * 3_600_000;

export const canMerge = (view: MergeView) => view.state === "open" && view.can_merge && !view.blocked && !!view.head_sha;

export const noteKey = ({ head_sha, blocked, refused, checks }: MergeView) =>
  head_sha && JSON.stringify([head_sha, blocked, refused, blocked === "failing" ? checks.failed : []]);

const moved = (flow: Flow, view: MergeView) =>
  view.state !== "merged" && !!flow.view?.head_sha && !!view.head_sha && flow.view.head_sha !== view.head_sha;

const refusedAsSeen = (view: MergeView, outcome: Outcome | null) => !!view.refused && outcome?.kind !== "changed";

const isSending = (view: MergeView) => view.state !== "merged" && view.blocked === "sending";

const unproven = ({ pressedAt }: Flow, view: MergeView, at: number) =>
  isSending(view) || (view.state !== "merged" && pressedAt !== null && at - pressedAt < SETTLE_MS);

const lookingFrom = (at: number) => ({ press: "looking" as const, heardAt: at, triedAt: at });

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
  if (flow.press === "merging") return view.state === "merged" ? next : flow;
  const kind = flow.outcome?.kind;
  if (flow.press === "looking" || kind === "unknown" || (unproven(flow, view, at) && !BUSY.has(flow.press))) return looked(flow, view, at);
  if (view.state === "merged") {
    if (flow.press === "asked" || flow.press === "noteAsked") next.press = "idle";
    if (kind === "offline") next.outcome = { kind: "lost" };
    else if (kind !== "lost" && kind !== "undoFailed") next.outcome = null;
    return next;
  }
  if (moved(flow, view)) {
    if (flow.press === "asked" || flow.press === "noteAsked") next.press = "idle";
    return { ...next, outcome: { kind: "changed", overtaken: false }, changed: changedBy(flow, view) };
  }
  if (flow.press === "noteAsked" && held && noteKey(held) !== noteKey(view)) next.press = "idle";
  if (kind === "blocked" && view.can_merge) next.outcome = null;
  if (flow.press === "asked" && (!canMerge(view) || refusedAsSeen(view, flow.outcome))) next.press = "idle";
  return next;
}

function mergeFailed(flow: Flow, refusal: MergeRefusal | null, at: number): Flow {
  const answered = refusal && "view" in refusal ? refusal : null;
  const settled: Flow = { ...flow, press: "idle", pressedAt: null };
  if (flow.view?.state === "merged" && answered?.view.state !== "merged") return { ...settled, outcome: { kind: "lost" } };
  if (!answered) {
    if (refusal?.code === "not_merged") return { ...settled, outcome: { kind: "offline", answering: false } };
    return { ...flow, ...lookingFrom(at) };
  }
  const view = answered.code === "refused" ? { ...answered.view, refused: answered.view.refused ?? answered.reason } : answered.view;
  if (isSending(view)) return looked(flow, view, at);
  const next: Flow = { ...settled, view, readAt: at, failed: false, outcome: null };
  if (view.state === "merged") return next;
  if (moved(flow, view)) return { ...next, outcome: { kind: "changed", overtaken: true }, changed: changedBy(flow, view) };
  return answered.code === "refused" ? next : { ...next, outcome: { kind: "blocked" } };
}

function looked(flow: Flow, view: MergeView, at: number): Flow {
  const next: Flow = { ...flow, press: "idle", view, readAt: at, failed: false };
  if (unproven(flow, view, at))
    return { ...next, ...lookingFrom(at), view: moved(flow, view) ? flow.view : view, outcome: null };
  next.pressedAt = null;
  if (view.state === "merged") return { ...next, outcome: { kind: "lost" } };
  if (moved(flow, view)) return { ...next, outcome: { kind: "changed", overtaken: true }, changed: changedBy(flow, view) };
  return { ...next, outcome: view.blocked || view.refused ? { kind: "blocked" } : { kind: "offline", answering: true } };
}

function rereviewed(before: Flow, after: Flow): Flow {
  const old = before.view;
  const view = after.view;
  if (!after.changed?.reviewStale || !old || !view?.review || old.head_sha !== view.head_sha) return after;
  if (old.review?.by === view.review.by && old.review.verdict === view.review.verdict) return after;
  return { ...after, changed: { ...after.changed, reviewStale: false } };
}

function step(flow: Flow, event: FlowEvent): Flow {
  const { view, press } = flow;
  switch (event.type) {
    case "read":
      return read(flow, event.view, event.at);
    case "readFailed": {
      if (press !== "looking") return flow.failed ? flow : { ...flow, failed: true };
      const heardAt = event.at - flow.triedAt > TRY_GAP_MS ? event.at : flow.heardAt;
      if (event.at - heardAt >= LOOK_LIMIT_MS) return { ...flow, press: "idle", failed: true, outcome: { kind: "unknown" } };
      return { ...flow, heardAt, triedAt: event.at, failed: true };
    }
    case "woke":
      return press === "looking" ? { ...flow, heardAt: event.at, triedAt: event.at } : flow;
    case "look":
      return press === "idle" && flow.outcome?.kind === "unknown" ? { ...flow, ...lookingFrom(event.at), outcome: null } : flow;
    case "followEnded":
      return flow.followEnded ? flow : { ...flow, followEnded: true };
    case "followed":
      if (view?.state !== "merged") return flow;
      return { ...flow, view: { ...view, live: event.live, undo: event.undo }, readAt: event.at, failed: false };
    case "ask":
      if (press !== "idle" || !view || !canMerge(view) || refusedAsSeen(view, flow.outcome) || flow.outcome?.kind === "unknown") return flow;
      return { ...flow, press: "asked" };
    case "notYet":
      if (press !== "asked" && press !== "undoAsked" && press !== "noteAsked") return flow;
      return { ...flow, press: "idle", outcome: press === "asked" ? flow.outcome : null };
    case "merge": {
      const kind = flow.outcome?.kind;
      const again = press === "idle" && (kind === "offline" || (!!view && refusedAsSeen(view, flow.outcome) && kind !== "unknown"));
      if ((press !== "asked" && !again) || !view || !canMerge(view) || event.head !== view.head_sha) return flow;
      return { ...flow, press: "merging", sent: event.head, pressedAt: event.at, outcome: null };
    }
    case "merged":
      if (press !== "merging") return flow;
      if (event.view.state === "merged")
        return { ...flow, press: "idle", pressedAt: null, view: event.view, readAt: event.at, failed: false, outcome: null };
      if (view?.state === "merged") return { ...flow, press: "idle", pressedAt: null, outcome: { kind: "lost" } };
      return { ...flow, ...lookingFrom(event.at) };
    case "mergeFailed":
      return press === "merging" ? mergeFailed(flow, event.refusal, event.at) : flow;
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
      return press === "noting" ? { ...flow, press: "idle", noted: event.about } : flow;
    case "noteFailed":
      return press === "noting" ? { ...flow, press: "noteAsked", outcome: { kind: "noteFailed" } } : flow;
    case "unnote":
      return press === "idle" && flow.noted ? { ...flow, press: "unnoting", outcome: null } : flow;
    case "unnoted":
      return press === "unnoting" ? { ...flow, press: "idle", noted: null } : flow;
    case "unnoteFailed":
      return press === "unnoting" ? { ...flow, press: "idle", outcome: { kind: "noteFailed" } } : flow;
    case "leave":
      if (BUSY.has(press) && press !== "looking") return flow;
      return { ...FRESH, noted: flow.noted, pressedAt: press === "looking" ? flow.pressedAt : null };
  }
}

export function flowReducer(flow: Flow, event: FlowEvent): Flow {
  const next = step(flow, event);
  return next === flow ? flow : rereviewed(flow, next);
}

const BLOCKED_PHASE: Record<string, Phase> = {
  failing: "failing",
  conflict: "conflict",
  changes_requested: "disputed",
  running: "running",
  draft: "draft",
  closed: "closed",
  sending: "looking",
};

const LIVE_PHASE: Record<string, Phase> = { waiting: "waiting", live: "live", failed: "stuck", none: "merged" };

export function phaseOf({ view, failed, press, outcome, noted }: Flow): Phase {
  if (!view) return failed ? "failed" : "loading";
  if (view.state === "merged") {
    if (press === "undoAsked" || press === "undoing") return press;
    return LIVE_PHASE[view.live?.state ?? "waiting"] ?? "waiting";
  }
  if (press === "merging" || press === "looking" || press === "noteAsked" || press === "noting") return press;
  if (press === "unnoting" || (noted !== null && noted === noteKey(view))) return "noted";
  if (outcome?.kind === "unknown") return "unknown";
  if (view.state === "closed" || view.state === "draft") return view.state;
  if (refusedAsSeen(view, outcome)) return "refused";
  if (view.blocked) return BLOCKED_PHASE[view.blocked] ?? "ready";
  if (press === "asked" && view.can_merge) return "asked";
  return outcome?.kind === "offline" && view.can_merge ? "offline" : "ready";
}

export function pollEvery({ view, press }: Flow): number | null {
  if (!view) return null;
  if (press === "looking") return LOOK_EVERY_MS;
  if (BUSY.has(press)) return null;
  if (view.state === "merged") return !view.live || view.live.state === "waiting" ? LIVE_EVERY_MS : null;
  if (view.state === "closed") return null;
  return view.checks.state === "running" || view.blocked === "running" ? CHECKS_EVERY_MS : null;
}
