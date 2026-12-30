import { useEffect, useMemo, useState } from "react";

import { cardsFor, CHANGED, openedBy, undoId, undoOf, type DataSet, type MergeCard } from "./data";

export const MOMENTS = ["asked", "merging", "unsure", "merged", "live", "back", "overtaken", "noteasked"] as const;
export type Moment = (typeof MOMENTS)[number];

export type Phase =
  | "ready"
  | "checking"
  | "asked"
  | "merging"
  | "unsure"
  | "unknown"
  | "offline"
  | "merged"
  | "live"
  | "stuck"
  | "undoAsked"
  | "undoing"
  | "undone"
  | "refused"
  | "noteAsked"
  | "noted";

export interface Step {
  phase: Phase;
  mergedAt: string;
  liveAt: string;
  from?: Phase;
  again?: boolean;
  lost?: boolean;
  overtaken?: boolean;
  seen?: boolean;
  due?: number;
}

type Steps = Record<string, Step>;

const HOLD_MS: Partial<Record<Phase, number>> = { merging: 1600, unsure: 3000, merged: 5000, undoing: 1600, checking: 4500 };
const PICTURE_MS = 15_000;
const DEPLOY_MIN = 2;
const FRESH: Step = { phase: "ready", mergedAt: "", liveAt: "" };
const MERGED: readonly Phase[] = ["merged", "live", "stuck", "undoAsked", "undoing", "undone"];
const OPENS_AT: Partial<Record<DataSet, Phase>> = {
  refused: "refused",
  offline: "offline",
  lostmerged: "merged",
  lostunknown: "unknown",
  deployfailed: "stuck",
};

const isMerged = (phase: Phase) => MERGED.includes(phase);
export const isStuck = ({ phase, from }: Step) => phase === "stuck" || (from === "stuck" && (phase === "undoAsked" || phase === "undoing"));

const clock = (minutesAgo = 0) =>
  new Date(Date.now() - minutesAgo * 60_000).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });

function follows(card: MergeCard, { phase, again, overtaken }: Step): Phase | null {
  if (phase === "merging") {
    if (card.outcome === "refused") return "refused";
    if (card.outcome === "overtaken" && !overtaken) return "ready";
    return card.outcome?.startsWith("lost") && !again ? "unsure" : "merged";
  }
  if (phase === "unsure") return card.outcome === "lostnothing" ? "offline" : card.outcome === "lostunknown" ? "unknown" : "merged";
  if (phase === "merged") return card.goesLive ? (card.outcome === "deployfailed" ? "stuck" : "live") : null;
  if (phase === "undoing") return "undone";
  return phase === "checking" ? "ready" : null;
}

function enter(card: MergeCard, step: Step, phase: Phase, hold = HOLD_MS[phase] ?? 0): Step {
  const next: Step = { ...step, phase, due: undefined };
  if (phase === "merged") next.mergedAt = clock();
  if (phase === "live") next.liveAt = clock();
  if (phase === "merging") next.lost = false;
  if (phase === "unsure") next.lost = true;
  if (step.phase === "merging" && phase === "ready") Object.assign(next, { overtaken: true, seen: false });
  return follows(card, next) ? { ...next, due: Date.now() + hold } : next;
}

function firstSteps(set: DataSet, moment: Moment | null, cards: MergeCard[]): Steps {
  const card = cards.find((c) => c.id === openedBy(set))!;
  const past: Step = { phase: "live", mergedAt: clock(DEPLOY_MIN), liveAt: clock() };
  const opens = OPENS_AT[set];
  if (moment === "live") return { [card.id]: past };
  if (moment === "back") return { [card.id]: { ...past, phase: "undone", from: "live" }, [undoId(card.id)]: enter(card, FRESH, "checking", PICTURE_MS) };
  if (moment === "asked") return { [card.id]: { ...FRESH, phase: "asked" } };
  if (moment === "overtaken") return { [card.id]: { ...FRESH, overtaken: true } };
  if (moment === "noteasked") return { [card.id]: { ...FRESH, phase: "noteAsked", from: opens ?? "ready" } };
  if (moment) return { [card.id]: enter(card, FRESH, moment, PICTURE_MS) };
  if (opens === "stuck") return { [card.id]: { ...FRESH, phase: opens, mergedAt: past.mergedAt } };
  if (opens === "merged") return { [card.id]: enter(card, { ...FRESH, lost: true }, opens, PICTURE_MS) };
  return opens ? { [card.id]: { ...FRESH, phase: opens } } : {};
}

export function useMerging(set: DataSet, moment: Moment | null) {
  const known = useMemo(() => cardsFor(set), [set]);
  const [steps, setSteps] = useState<Steps>(() => firstSteps(set, moment, known));

  const cards = useMemo(
    () =>
      known.flatMap((card) => {
        const step = steps[card.id] ?? FRESH;
        const clash = card.clash || (!!card.clashesAfter && isMerged(steps[card.clashesAfter]?.phase ?? "ready"));
        const now: MergeCard = { ...card, clash, ...(step.overtaken && CHANGED) };
        return step.phase === "undone" ? [now, undoOf(card, step.from === "live")] : [now];
      }),
    [known, steps]
  );

  useEffect(() => {
    const timers = cards.flatMap((card) => {
      const step = steps[card.id];
      const phase = step?.due && follows(card, step);
      if (!phase) return [];
      const run = () =>
        setSteps((all) => {
          const moved = { ...all, [card.id]: enter(card, all[card.id], phase) };
          return phase === "undone" ? { ...moved, [undoId(card.id)]: enter(card, FRESH, "checking") } : moved;
        });
      return [setTimeout(run, Math.max(0, step.due! - Date.now()))];
    });
    return () => timers.forEach(clearTimeout);
  }, [cards, steps]);

  const stepOf = (id: string) => steps[id] ?? FRESH;
  const move = (card: MergeCard, phase: Phase, over: Partial<Step> = {}) =>
    setSteps((all) => ({ ...all, [card.id]: enter(card, { ...(all[card.id] ?? FRESH), ...over }, phase) }));

  const waiting = cards.filter((c) => !isMerged(stepOf(c.id).phase) || isStuck(stepOf(c.id)));
  const canMerge = (c: MergeCard) => stepOf(c.id).phase === "ready" && !c.clash && !c.checks?.failed;

  return {
    waiting,
    stuck: waiting.filter((c) => isStuck(stepOf(c.id))),
    done: cards.filter((c) => !waiting.includes(c) && stepOf(c.id).phase !== "undone"),
    stepOf,
    move,
    shownFor: (id: string) => cards.find((c) => c.id === (stepOf(id).phase === "undone" ? undoId(id) : id)) ?? null,
    nextAfter(card: MergeCard) {
      const rest = waiting.filter((c) => c.id !== card.id);
      const ready = rest.filter(canMerge);
      return { left: rest.length, next: ready.find((c) => c.slug === card.slug) ?? ready[0] ?? null };
    },
    leave(id: string) {
      setSteps((all) => {
        const step = all[id] ?? FRESH;
        const goesBack = step.phase === "undoAsked" || step.phase === "noteAsked";
        const undecided = step.phase === "asked" || step.phase === "offline";
        return { ...all, [id]: { ...step, seen: true, phase: goesBack ? (step.from ?? "ready") : undecided ? "ready" : step.phase } };
      });
    },
  };
}

export type Merging = ReturnType<typeof useMerging>;
