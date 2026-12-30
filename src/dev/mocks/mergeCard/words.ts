import { PROJECTS, type MergeCard } from "./data";
import type { Phase } from "./useMerging";

export type Tone = "quiet" | "undo" | "good" | "warn" | "err" | "busy";

export interface Fact {
  key: string;
  tone: Tone;
  text: string;
  aside?: string;
}

const LARGE_FROM = 2000;

const number = (n: number) => n.toLocaleString("en-GB");
const lines = (n: number) => `${number(n)} ${n === 1 ? "line" : "lines"}`;

export function waited(hours: number): string {
  if (hours < 1) return "just now";
  return hours < 48 ? `${Math.round(hours)} h` : `${Math.round(hours / 24)} days`;
}

export function whereWords(card: MergeCard, phase: Phase, at: string | null): string {
  const waits = card.hours < 1 ? "opened just now" : `waiting ${waited(card.hours)}`;
  return [PROJECTS[card.slug], `${card.repo}#${card.number}`, at && phase !== "ready" ? `merged ${at}` : waits].join(" · ");
}

function reviewFact({ review, undoes }: MergeCard): Fact {
  const key = "review";
  if (undoes) return { key, tone: "undo", text: `Not reviewed: it only undoes #${undoes.number}` };
  if (!review) return { key, tone: "warn", text: "Nobody reviewed it" };
  if (review.stale) return { key, tone: "warn", text: "Reviewed before the last change", aside: `${waited(review.hours)} ago` };
  return { key, tone: "good", text: `${review.by} approved it`, aside: `${waited(review.hours)} ago` };
}

function checksFact({ checks }: MergeCard, phase: Phase): Fact {
  const key = "checks";
  if (phase === "checking") return { key, tone: "busy", text: "Checks are running" };
  if (!checks?.passed) return { key, tone: "warn", text: "No checks ran" };
  if (checks.failed) return { key, tone: "err", text: `${checks.failed} failed`, aside: `${checks.passed} passed` };
  return { key, tone: "good", text: checks.passed === 1 ? "1 check passed" : `${checks.passed} checks passed` };
}

function sizeFact({ added, removed }: MergeCard): Fact {
  const key = "size";
  if (added >= LARGE_FROM) return { key, tone: "warn", text: `Large: ${number(added)} new lines`, aside: `${number(removed)} removed` };
  return { key, tone: "quiet", text: `${lines(added)} added, ${number(removed)} removed` };
}

export function factsOf(card: MergeCard, phase: Phase): Fact[] {
  const secrets: Fact[] = card.secrets ? [{ key: "secrets", tone: "warn", text: "Touches secrets" }] : [];
  return [...secrets, reviewFact(card), checksFact(card, phase), sizeFact(card)];
}

export function cautions(card: MergeCard): string {
  const found = [
    card.secrets && "Touches secrets.",
    !card.undoes && !card.review && "Nobody reviewed it.",
    card.review?.stale && "The review is from before the last change.",
    !card.checks?.passed && "No checks ran.",
  ];
  return found.filter(Boolean).join(" ");
}

export const afterMerge = (card: MergeCard) =>
  card.goesLive ? "Goes into main and live by itself, in about 2 minutes." : "Goes into main. Nothing goes live until you deploy it.";

export function rowWords(card: MergeCard, phase: Phase): { tone: Tone; text: string } {
  if (phase === "noted") return { tone: "quiet", text: "Waits for Claude, you left a note" };
  if (card.clash) return { tone: "warn", text: "No longer fits main" };
  const facts = factsOf(card, phase);
  const loud = facts.find((f) => f.tone === "err") ?? facts.find((f) => f.tone === "warn") ?? facts.find((f) => f.tone === "busy");
  if (loud) return loud;
  return { tone: "quiet", text: `${card.undoes ? "Undoes a change" : "Reviewed"}, ${card.goesLive ? "goes live by itself" : "you deploy it"}` };
}

export function doneWords(card: MergeCard, phase: Phase, at: string): { tone: Tone; text: string } {
  if (phase === "stuck") return { tone: "err", text: "Merged, but it did not go live" };
  if (phase === "live") return { tone: "quiet", text: `Live since ${at}` };
  return { tone: "quiet", text: card.goesLive ? "Merged, going live" : `Merged ${at}, waits for you to deploy it` };
}
