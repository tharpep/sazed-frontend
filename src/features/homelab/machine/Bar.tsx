import { cn } from "@/lib/utils";

import { gib } from "../format";
import { nearlyFull, percent, type Fill } from "./model";

function Track({ part, warn, className }: { part: number; warn?: boolean; className?: string }) {
  return (
    <span aria-hidden="true" className={cn("block h-1 overflow-hidden rounded-full bg-line", className)}>
      <span className={cn("block h-full rounded-full", warn ? "bg-warn" : "bg-muted-foreground")} style={{ width: `${Math.min(100, part)}%` }} />
    </span>
  );
}

const short = (bytes: number) => gib(bytes).replace(/\.0$/, "");

export function HeadBar({ fill, what, whole }: { fill: Fill; what: string; whole?: boolean }) {
  const say = whole ? (bytes: number) => String(Math.round(bytes / 1024 ** 3)) : short;
  return (
    <span className="flex min-w-0 flex-1 flex-col gap-1.5 desk:max-w-56">
      <span className="text-caption font-normal text-ink-2 tabular-nums">
        {say(fill.used)} of {say(fill.total)} GB {what}
      </span>
      <Track part={percent(fill)} warn={what === "disk" && nearlyFull(fill)} />
    </span>
  );
}

export function FactBar({ label, words, part, warn }: { label: string; words: string; part: number; warn?: boolean }) {
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex justify-between gap-3 text-meta">
        <dt className="min-w-0 text-ink-2 [overflow-wrap:anywhere]">{label}</dt>
        <dd className={cn("shrink-0 tabular-nums", warn ? "font-medium text-warn" : "text-ink")}>{words}</dd>
      </div>
      <Track part={part} warn={warn} />
    </div>
  );
}

export function FillBar({ label, fill, disk }: { label: string; fill: Fill; disk?: boolean }) {
  return <FactBar label={label} words={`${short(fill.used)} of ${short(fill.total)} GB`} part={percent(fill)} warn={disk && nearlyFull(fill)} />;
}
