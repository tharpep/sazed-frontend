import type { Report, Turn, View } from "./bridge";

const things = (n: number) => `${n} ${n === 1 ? "thing" : "things"}`;

export function headline({ findings, unchecked }: Report): string {
  const fix = findings.filter((f) => f.level === "fix").length;
  const look = findings.length - fix;
  if (fix && look) return `${things(fix)} to fix, ${look} to look at`;
  if (fix) return `${things(fix)} to fix`;
  if (look) return `${things(look)} to look at`;
  return unchecked.length ? "Nothing to fix in what could be checked" : "Nothing needs fixing";
}

export const SAZED: Record<View["sazed"], string> = {
  ready: "",
  away: "Sazed isn't connected",
  off: "Sazed isn't set up on this PC",
};

export const answering = ({ state }: Turn) => state === "starting" || state === "thinking";

export function answerNews(turn: Turn): string {
  if (answering(turn)) return "Answering";
  if (turn.state === "failed") return turn.said ? "The answer broke off" : "No answer this time";
  return turn.state === "stopped" ? "Stopped" : "Answered";
}
