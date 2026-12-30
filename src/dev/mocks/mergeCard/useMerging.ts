import { useEffect, useMemo, useState } from "react";

import { cardsFor, openedBy, undoId, undoOf, type DataSet, type MergeCard } from "./data";

export const MOMENTS = ["asked", "merging", "unsure", "merged", "live", "back"] as const;
export type Moment = (typeof MOMENTS)[number];

export type Phase =
  | "ready"
  | "checking"
  | "asked"
  | "merging"
  | "unsure"
  | "merged"
  | "live"
  | "stuck"
  | "undoAsked"
  | "undoing"
  | "undone"
  | "refused"
  | "offline"
  | "noted";

export interface Step {
  phase: Phase;
  at: string;
  from?: Phase;
  again?: boolean;
  due?: number;
}

type Steps = Record<string, Step>;

const HOLD_MS: Partial<Record<Phase, number>> = { merging: 1600, unsure: 3000, merged: 5000, undoing: 1600, checking: 4500 };
const PICTURE_MS = 15_000;
const FRESH: Step = { phase: "ready", at: "" };
const MERGED: readonly Phase[] = ["merged", "live", "stuck", "undoAsked", "undoing", "undone"];
const UNDECIDED: readonly Phase[] = ["asked", "refused", "offline", "undoAsked"];

export const isMerged = (phase: Phase) => MERGED.includes(phase);

const clock = () => new Date().toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });

function follows(card: MergeCard, { phase, again }: Step): Phase | null {
  if (phase === "merging") {
    if (card.outcome === "refused") return "refused";
    if (card.outcome === "offline") return again ? "unsure" : "offline";
    return "merged";
  }
  if (phase === "unsure") return "merged";
  if (phase === "merged") return card.goesLive ? (card.outcome === "deployfailed" ? "stuck" : "live") : null;
  if (phase === "undoing") return "undone";
  return phase === "checking" ? "ready" : null;
}

function enter(card: MergeCard, step: Step, phase: Phase, hold = HOLD_MS[phase] ?? 0): Step {
  const next: Step = { ...step, phase, due: undefined };
  if (phase === "merged" || phase === "live") next.at = clock();
  return follows(card, next) ? { ...next, due: Date.now() + hold } : next;
}

function firstSteps(set: DataSet, moment: Moment | null, cards: MergeCard[]): Steps {
  const card = cards.find((c) => c.id === openedBy(set))!;
  const start = { ...FRESH, at: moment || set === "deployfailed" ? clock() : "" };
  if (moment === "back") return { [card.id]: { ...start, phase: "undone" }, [undoId(card.id)]: enter(card, FRESH, "checking", PICTURE_MS) };
  if (moment === "asked") return { [card.id]: { ...FRESH, phase: "asked" } };
  if (moment) return { [card.id]: enter(card, start, moment, PICTURE_MS) };
  if (set === "refused" || set === "offline") return { [card.id]: { ...FRESH, phase: set } };
  return set === "deployfailed" ? { [card.id]: { ...start, phase: "stuck" } } : {};
}

export function useMerging(set: DataSet, moment: Moment | null) {
  const known = useMemo(() => cardsFor(set), [set]);
  const [steps, setSteps] = useState<Steps>(() => firstSteps(set, moment, known));

  const cards = useMemo(() => {
    const phaseOf = (id?: string) => (id && steps[id]?.phase) || "ready";
    return known.flatMap((card) => {
      const now = card.clashesAfter && isMerged(phaseOf(card.clashesAfter)) ? { ...card, clash: true } : card;
      return phaseOf(card.id) === "undone" ? [now, undoOf(card, steps[card.id].at)] : [now];
    });
  }, [known, steps]);

  useEffect(() => {
    const timers = cards.flatMap((card) => {
      const step = steps[card.id];
      const phase = step?.due && follows(card, step);
      if (!phase) return [];
      const run = () =>
        setSteps((all) => {
          const moved = { ...all, [card.id]: enter(card, all[card.id], phase) };
          return phase === "undone" ? { ...moved, [undoId(card.id)]: enter(undoOf(card, step.at), FRESH, "checking") } : moved;
        });
      return [setTimeout(run, Math.max(0, step.due! - Date.now()))];
    });
    return () => timers.forEach(clearTimeout);
  }, [cards, steps]);

  const stepOf = (id: string) => steps[id] ?? FRESH;
  const move = (card: MergeCard, phase: Phase, over: Partial<Step> = {}) =>
    setSteps((all) => ({ ...all, [card.id]: enter(card, { ...(all[card.id] ?? FRESH), ...over }, phase) }));

  const waiting = cards.filter((c) => !isMerged(stepOf(c.id).phase));
  const canMerge = (c: MergeCard) => stepOf(c.id).phase === "ready" && !c.clash && !c.checks?.failed;

  return {
    cards,
    waiting,
    done: cards.filter((c) => isMerged(stepOf(c.id).phase) && stepOf(c.id).phase !== "undone"),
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
        const step = all[id];
        if (!step || !UNDECIDED.includes(step.phase)) return all;
        return { ...all, [id]: { ...step, phase: step.phase === "undoAsked" ? (step.from ?? "live") : "ready" } };
      });
    },
  };
}

export type Merging = ReturnType<typeof useMerging>;
