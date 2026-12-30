import { PROJECTS, type MergeCard } from "./data";
import { isStuck, type Phase, type Step } from "./useMerging";

export type Tone = "quiet" | "undo" | "good" | "warn" | "err" | "busy";

export interface Fact {
  key: string;
  tone: Tone;
  text: string;
  aside?: string;
}

const LARGE_FROM = 2000;

export const REFUSAL = "The branch must be up to date with main first.";

const number = (n: number) => n.toLocaleString("en-GB");
const lines = (n: number) => `${number(n)} ${n === 1 ? "line" : "lines"}`;

export function waited(hours: number): string {
  if (hours < 1) return "just now";
  return hours < 48 ? `${Math.round(hours)} h` : `${Math.round(hours / 24)} days`;
}

export function whereWords(card: MergeCard, { mergedAt }: Step): string {
  const waits = card.hours < 1 ? "opened just now" : `waiting ${waited(card.hours)}`;
  return [PROJECTS[card.slug], `${card.repo}#${card.number}`, mergedAt ? `merged ${mergedAt}` : waits].join(" · ");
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

const isLoud = ({ tone }: Fact) => tone === "warn" || tone === "err";

export function factsOf(card: MergeCard, phase: Phase): { warnings: Fact[]; checked: Fact[] } {
  const secrets: Fact[] = card.secrets ? [{ key: "secrets", tone: "warn", text: "Touches secrets" }] : [];
  const facts = [...secrets, reviewFact(card), checksFact(card, phase), sizeFact(card)];
  return { warnings: facts.filter(isLoud), checked: facts.filter((f) => !isLoud(f)) };
}

export const cautions = (card: MergeCard) =>
  factsOf(card, "asked")
    .warnings.map(({ text }) => `${text}.`)
    .join(" ");

export const staysWords = ({ undoes }: MergeCard) => `The change stays ${undoes?.wasLive ? "live" : "in main"} until you merge this.`;

export function afterMerge(card: MergeCard): string {
  if (card.undoes) return `${staysWords(card)} ${card.goesLive ? "It is gone about 2 minutes later." : "Then you deploy it."}`;
  return card.goesLive ? "Goes into main and live by itself, in about 2 minutes." : "Goes into main. Nothing goes live until you deploy it.";
}

export function askWords(card: MergeCard, from: Phase | undefined): string {
  const pull = `${card.repo}#${card.number}`;
  if (from === "refused") return `GitHub would not merge ${pull}: the branch must be up to date with main. Fix that, run the checks again and tell me.`;
  if (card.checks?.failed) return `The check "${card.checks.failed}" fails on ${pull}. Fix it and tell me when it passes.`;
  return `${pull} no longer fits main. Bring it up to date, run the checks again and tell me.`;
}

type Reason = Pick<Fact, "tone" | "text">;
const warn = (text: string): Reason => ({ tone: "warn", text });

export function reasonsOf(card: MergeCard, step: Step): Reason[] {
  const { phase, from } = step;
  if (isStuck(step)) return [{ tone: "err", text: "Merged, but it did not go live" }];
  if (phase === "noted") return [{ tone: "quiet", text: "You asked Claude to fix it" }];
  if (card.undoes) return [{ tone: "quiet", text: `Takes back #${card.undoes.number}${phase === "checking" ? ", checks are running" : ""}` }];
  const first: Reason[] = [];
  if (phase === "refused" || (phase === "noteAsked" && from === "refused")) first.push(warn("GitHub said no: not up to date with main"));
  if (phase === "unsure" || phase === "unknown") first.push(warn("Can't tell if it was merged"));
  if (card.clash) first.push(warn("No longer fits main"));
  return [...first, ...factsOf(card, phase).warnings];
}

export function doneWords(card: MergeCard, { mergedAt, liveAt }: Step): string {
  if (liveAt) return card.undoes ? `Taken back at ${liveAt}` : `Live since ${liveAt}`;
  return card.goesLive ? `Merged ${mergedAt}, going live` : `Merged ${mergedAt}, you deploy it`;
}
