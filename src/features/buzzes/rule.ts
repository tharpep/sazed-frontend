import type { BuzzKind } from "@/api/buzzes";

const names = (kinds: BuzzKind[]) => kinds.map((kind) => `"${kind.name}"`).join(", ");

export function ruleText(kinds: BuzzKind[]): string {
  const off = kinds.filter((kind) => kind.group !== "never" && !kind.on);
  const night = kinds.filter((kind) => kind.on && kind.at_night);
  const except = off.length === 0 ? "" : `, except for ${names(off)}`;
  const quiet = night.length === 0 ? "everything waits for 07:00" : `only ${names(night)} gets through and the rest waits for 07:00`;
  return `Your phone buzzes when something needs you, something breaks or a date is close${except}. From 23:00 to 07:00 ${quiet}.`;
}
