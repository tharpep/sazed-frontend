import type { Digest, DigestLine, DigestOutcome } from "@/api/record";
import type { Tone } from "@/components/system/tone";

const UNKNOWN_TOOL = "unknown tool";
const NO_ERROR = "No error was recorded.";

const ASKED_WORDS: Partial<Record<DigestOutcome, string>> = {
  approved: "you approved, it ran",
  approved_failed: "you approved, it failed",
  denied: "you denied it",
  expired: "expired unanswered",
  waiting: "waiting for you above",
};

export interface DigestGroups {
  failed: DigestLine[];
  asked: DigestLine[];
  did: DigestLine[];
}

export function groupLines(lines: readonly DigestLine[]): DigestGroups {
  const groups: DigestGroups = { failed: [], asked: [], did: [] };
  for (const line of [...lines].sort((a, b) => Date.parse(b.at) - Date.parse(a.at))) groups[line.kind].push(line);
  return groups;
}

export function isRunLine(line: Pick<DigestLine, "id">): boolean {
  return line.id.startsWith("run:");
}

export function canMarkFine(line: Pick<DigestLine, "verdict" | "outcome">): boolean {
  return line.verdict === null && line.outcome !== "waiting";
}

const capitalised = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

export function lineTitle(line: DigestLine): string {
  if (isRunLine(line)) return line.outcome === "missed" ? `${line.who} missed its run` : `${line.who} failed`;
  if (line.effect) return capitalised(line.effect);
  const tool = line.tool ?? UNKNOWN_TOOL;
  if (line.kind === "asked") return `Asked to run ${tool}`;
  if (line.kind === "did") return `Ran ${tool}`;
  if (line.outcome === "refused") return `${tool} was refused`;
  if (line.outcome === "interrupted") return `${tool} was interrupted`;
  return `${tool} failed`;
}

export function askedWord(outcome: DigestOutcome): string {
  return ASKED_WORDS[outcome] ?? outcome;
}

export function lineDescription(line: DigestLine): string {
  if (isRunLine(line)) return line.detail ?? NO_ERROR;
  if (line.kind === "asked") return `${line.who} · ${askedWord(line.outcome)}`;
  if (line.kind === "failed" && line.detail) return `${line.who} · ${line.detail}`;
  return line.who;
}

export function lineTone(line: Pick<DigestLine, "kind" | "outcome">): Tone {
  if (line.kind === "failed") return "err";
  return line.outcome === "waiting" ? "warn" : "neutral";
}

export function unreviewedLines(lines: readonly DigestLine[]): DigestLine[] {
  return lines.filter(canMarkFine);
}

export function briefTitle(lines: readonly DigestLine[]): string {
  const open = groupLines(unreviewedLines(lines));
  return [
    open.did.length > 0 && `${open.did.length} done on its own`,
    open.asked.length > 0 && `${open.asked.length} asked`,
    open.failed.length > 0 && `${open.failed.length} failed`,
  ]
    .filter(Boolean)
    .join(" · ");
}

export function briefLine(lines: readonly DigestLine[]): DigestLine | null {
  const open = groupLines(unreviewedLines(lines));
  return open.failed[0] ?? open.asked[0] ?? open.did[0] ?? null;
}

export function briefTone(lines: readonly DigestLine[]): Tone {
  return unreviewedLines(lines).some((line) => line.kind === "failed") ? "err" : "ok";
}

function withVerdict(digest: Digest, id: string, verdict: "fine" | null): Digest {
  const line = digest.lines.find((l) => l.id === id);
  if (!line || line.verdict === verdict || line.outcome === "waiting") return digest;
  return {
    ...digest,
    lines: digest.lines.map((l) => (l.id === id ? { ...l, verdict } : l)),
    unreviewed: Math.max(0, digest.unreviewed + (verdict === "fine" ? -1 : 1)),
  };
}

export function withFine(digest: Digest, id: string): Digest {
  return withVerdict(digest, id, "fine");
}

export function withoutFine(digest: Digest, id: string): Digest {
  return withVerdict(digest, id, null);
}
