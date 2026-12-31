import type { MergeView } from "@/api/merging";

import { phaseOf, SERVER_FOLLOWS_MS, type Flow } from "./flow";

export type Tone = "quiet" | "undo" | "good" | "warn" | "err" | "busy";

export interface Fact {
  key: string;
  tone: Tone;
  text: string;
  aside?: string;
}

export interface FooterWords {
  tone: Tone;
  lead?: string;
  text?: string;
  quote?: string;
}

interface About {
  failed?: readonly string[];
  additions?: number | null;
  undoes?: number;
}

const NOTE_LIMIT = 2000;

const number = (n: number) => n.toLocaleString("en-GB");
const lines = (n: number) => `${number(n)} ${n === 1 ? "line" : "lines"}`;
const minutes = (n: number) => `${n} ${n === 1 ? "minute" : "minutes"}`;
const joined = (...parts: (string | false | null | undefined)[]) => parts.filter(Boolean).join(" ");

export const pullName = ({ repo, number: n }: Pick<MergeView, "repo" | "number">) => `${repo.split("/").pop()}#${n}`;

export function warningWords(code: string, { failed, additions, undoes }: About = {}): string {
  switch (code) {
    case "not_live":
      return "It did not go live";
    case "failing":
      return failed?.length ? `${failed.join(", ")} failed` : "A check failed";
    case "changes_requested":
      return "The review asked for changes";
    case "conflict":
      return "It no longer fits main";
    case "refused":
      return "GitHub said no";
    case "protected":
      return "Marked as protected";
    case "unreviewed":
      return "Nobody reviewed it";
    case "no_checks":
      return "No checks ran";
    case "large":
      return typeof additions === "number" ? `Large: ${number(additions)} new lines` : "Large";
    case "undo":
      return undoes === undefined ? "Takes back a change" : `Takes back #${undoes}`;
    default:
      return code.replace(/_/g, " ");
  }
}

function waitedWords(since: string, now: number): string {
  const hours = (now - Date.parse(since)) / 3_600_000;
  if (hours < 1) return "just now";
  return hours < 48 ? `${Math.round(hours)} h` : `${Math.round(hours / 24)} days`;
}

export function clockWords(iso: string, now: number): string {
  const at = new Date(iso);
  if (at.toDateString() !== new Date(now).toDateString()) return at.toLocaleDateString("en-GB", { day: "numeric", month: "short" });
  return at.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
}

function whenWords({ state, merged_at, waiting_since }: MergeView, now: number): string | null {
  if (state === "merged") return merged_at ? `merged ${clockWords(merged_at, now)}` : "merged";
  if (!waiting_since) return null;
  const waited = waitedWords(waiting_since, now);
  return waited === "just now" ? "opened just now" : `waiting ${waited}`;
}

export const whereWords = (view: MergeView, now: number) =>
  [view.project?.name, pullName(view), whenWords(view, now)].filter(Boolean).join(" · ");

function reviewFact({ review, undoes, warnings }: MergeView, stale: boolean): Fact {
  const key = "review";
  if (warnings.includes("changes_requested") || review?.verdict === "request_changes")
    return { key, tone: "warn", text: warningWords("changes_requested") };
  if (!review && undoes) return { key, tone: "undo", text: `Not reviewed: it only undoes #${undoes.number}` };
  if (!review) return { key, tone: "warn", text: warningWords("unreviewed") };
  if (stale) return { key, tone: "warn", text: "Reviewed before the last change" };
  const approved = review.verdict.startsWith("approve");
  return { key, tone: approved ? "good" : "quiet", text: `${review.by} ${approved ? "approved" : "reviewed"} it` };
}

function checksFact({ checks, blocked }: MergeView): Fact {
  const key = "checks";
  const { state, passed, failed } = checks;
  if (state === "running" || blocked === "running") return { key, tone: "busy", text: "Checks are running" };
  if (state === "failing")
    return { key, tone: "err", text: warningWords("failing", { failed }), ...(passed > 0 && { aside: `${passed} passed` }) };
  if (state === "none" || !passed) return { key, tone: "warn", text: warningWords("no_checks") };
  return { key, tone: "good", text: passed === 1 ? "1 check passed" : `${passed} checks passed` };
}

function sizeFact({ additions, deletions, warnings }: MergeView): Fact | null {
  const key = "size";
  if (warnings.includes("large")) {
    const aside = typeof deletions === "number" ? { aside: `${number(deletions)} removed` } : {};
    return { key, tone: "warn", text: warningWords("large", { additions }), ...aside };
  }
  if (typeof additions !== "number" || typeof deletions !== "number") return null;
  return { key, tone: "quiet", text: `${lines(additions)} added, ${number(deletions)} removed` };
}

const isLoud = ({ tone }: Fact) => tone === "warn" || tone === "err";

export function factsOf(view: MergeView, changed: Flow["changed"]): { warnings: Fact[]; checked: Fact[] } {
  const marked: Fact[] = view.warnings.includes("protected") ? [{ key: "protected", tone: "warn", text: warningWords("protected") }] : [];
  const size = sizeFact(view);
  const facts = [...marked, reviewFact(view, !!changed?.reviewStale), checksFact(view), ...(size ? [size] : [])];
  return { warnings: facts.filter(isLoud), checked: facts.filter((fact) => !isLoud(fact)) };
}

export const cautions = (view: MergeView, changed: Flow["changed"]) =>
  factsOf(view, changed)
    .warnings.map(({ text }) => `${text}.`)
    .join(" ");

export const staysWords = ({ undoes }: MergeView) => `The change stays ${undoes?.was_live ? "live" : "in main"} until you merge this.`;

const laterWords = ({ deploys }: MergeView) => (deploys.minutes ? `in about ${minutes(deploys.minutes)}` : null);

export function afterMerge(view: MergeView): string {
  const { by_itself } = view.deploys;
  const later = laterWords(view);
  if (view.undoes) {
    const then = by_itself === false ? "Then you deploy it." : by_itself && later ? `It is gone about ${minutes(view.deploys.minutes!)} later.` : null;
    return joined(staysWords(view), then);
  }
  if (by_itself === false) return "Goes into main. Nothing goes live until you deploy it.";
  if (!by_itself) return "Goes into main.";
  return later ? `Goes into main and live by itself, ${later}.` : "Goes into main and live by itself.";
}

export function askWords(view: MergeView): string {
  const pull = pullName(view);
  const { failed } = view.checks;
  let words = `${pull} no longer fits main. Bring it up to date, run the checks again and tell me.`;
  if (view.refused)
    words = `GitHub would not merge ${pull}: ${view.refused.replace(/[.\s]+$/, "")}. Fix that, run the checks again and tell me.`;
  else if (view.blocked === "failing") {
    const names = failed.map((name) => `"${name}"`).join(", ");
    const what = failed.length > 1 ? `The checks ${names} fail` : failed.length ? `The check ${names} fails` : "A check fails";
    words = `${what} on ${pull}. Fix it and tell me when ${failed.length > 1 ? "they pass" : "it passes"}.`;
  } else if (view.blocked === "changes_requested")
    words = `The review of ${pull} asked for changes. Make them, run the checks again and tell me.`;
  return words.slice(0, NOTE_LIMIT);
}

export function overdueAt({ merged_at, deploys }: MergeView): number | null {
  return merged_at && deploys.by_itself && deploys.minutes ? Date.parse(merged_at) + deploys.minutes * 60_000 : null;
}

function waitingWords(view: MergeView, lead: string, gaveUp: boolean, now: number): FooterWords {
  if (gaveUp || (view.merged_at && now - Date.parse(view.merged_at) >= SERVER_FOLLOWS_MS))
    return { tone: "quiet", lead, text: "Not seen live yet." };
  const overdue = overdueAt(view);
  if (overdue !== null && now >= overdue) return { tone: "busy", lead, text: "Going live. This is taking longer than usual." };
  const what = view.undoes ? "The change is gone" : "It goes live";
  const goes = view.deploys.by_itself ? `${what} ${laterWords(view) ?? "by itself"}. ` : "";
  return { tone: "busy", lead, text: `${goes}You can close this.` };
}

function mergedWords({ outcome, followEnded }: Flow, view: MergeView, now: number): FooterWords {
  const lost = outcome?.kind === "lost";
  const lead = lost ? "It was merged." : "Merged.";
  switch (view.live?.state ?? "waiting") {
    case "live": {
      const at = view.live?.at ? clockWords(view.live.at, now) : null;
      if (view.undoes) return { tone: "good", lead: at ? `Taken back at ${at}` : "Taken back" };
      return { tone: "good", lead: at ? `Live since ${at}` : "Live" };
    }
    case "failed":
      return { tone: "err", lead: "Merged, but it did not go live.", text: "The version from before is still up." };
    case "none": {
      if (view.undo) return { tone: "good", lead: "Merged." };
      const { by_itself } = view.deploys;
      const text = by_itself === false ? "Nothing goes live until you deploy it." : by_itself ? "No deploy started." : undefined;
      return { tone: "good", lead, text };
    }
    default:
      return waitingWords(view, lead, followEnded, now);
  }
}

function changedWords({ outcome }: Flow): FooterWords | null {
  if (outcome?.kind !== "changed") return null;
  const lead = joined(outcome.overtaken && "Nothing was merged.", "It changed since you opened this.");
  return { tone: "warn", lead, text: "Have another look." };
}

export function footerWords(flow: Flow, now: number): FooterWords {
  const { view, outcome, changed } = flow;
  const phase = phaseOf(flow);
  if (!view) return { tone: "quiet" };
  const nothing = (outcome?.kind === "blocked" || (outcome?.kind === "changed" && outcome.overtaken)) && "Nothing was merged.";
  const project = view.project?.name;
  switch (phase) {
    case "asked":
    case "merging":
      return { tone: "warn", lead: cautions(view, changed), text: afterMerge(view) };
    case "looking":
      return { tone: "warn", lead: "GitHub stopped answering." };
    case "unknown":
      return { tone: "warn", lead: "Still can't tell.", text: "Look on GitHub before you press again." };
    case "offline":
      return {
        tone: "warn",
        lead: "Nothing was merged.",
        text: outcome?.kind === "offline" && outcome.answering ? "GitHub is answering again." : undefined,
      };
    case "waiting":
    case "live":
    case "stuck":
    case "merged":
      return mergedWords(flow, view, now);
    case "undoAsked":
    case "undoing": {
      const text = "This opens a pull request that undoes it. Nothing changes until you merge that one.";
      if (outcome?.kind !== "undoFailed") return { tone: "quiet", text };
      if (outcome.reason) return { tone: "warn", lead: "No undo was made.", text: outcome.reason };
      return { tone: "warn", lead: "No answer about the undo.", text: "Pressing again won't make a second one." };
    }
    case "refused":
      return { tone: "warn", lead: "GitHub said no. Nothing was merged.", text: view.refused ?? undefined };
    case "noteAsked":
    case "noting":
      return {
        tone: "quiet",
        ...(outcome?.kind === "noteFailed" && { tone: "warn" as const, lead: "The note was not left." }),
        text: `The next Claude session on ${project} will read this:`,
        quote: askWords(view),
      };
    case "noted":
      if (outcome?.kind === "noteFailed") return { tone: "warn", lead: "The note is still there." };
      return { tone: "good", lead: "Note left.", text: `The next Claude session on ${project} reads it.` };
    case "failing":
      return {
        tone: "err",
        lead: joined(nothing, `${warningWords("failing", { failed: view.checks.failed })}.`),
        text: "It can't be merged until that passes.",
      };
    case "conflict":
      return { tone: "warn", lead: joined(nothing, `${warningWords("conflict")}.`), text: "Another change touched the same lines." };
    case "disputed":
      return {
        tone: "warn",
        lead: joined(nothing, `${warningWords("changes_requested")}.`),
        text: "It can't be merged until that is settled.",
      };
    case "closed":
      return { tone: "quiet", lead: joined(nothing, "Closed without merging.") };
    case "draft":
      return { tone: "quiet", lead: joined(nothing, "It is still a draft.") };
    default: {
      const stays = view.undoes ? joined(staysWords(view), phase === "running" && "Its checks are still running.") : undefined;
      return changedWords(flow) ?? { tone: "quiet", ...(nothing && { tone: "warn" as const, lead: nothing }), text: stays };
    }
  }
}
