import { Check } from "lucide-react";

import { cn } from "@/lib/utils";

import { LOOK_WORD, type Look } from "./words";

const LOOK_CLASS: Record<Look, string> = {
  done: "border-ok bg-ok text-surface",
  in_flight: "border-primary bg-primary text-surface",
  next: "border-ink-2 bg-surface text-ink-2",
  planned: "border-ink-2 bg-surface text-ink-2",
  needs_me: "border-warn bg-warn text-surface",
  later: "border-warn bg-surface text-warn",
  stalled: "border-dashed border-primary bg-surface text-primary",
  blocked: "border-err bg-surface text-err",
};

const SIZE_CLASS = { sm: "size-3.5", md: "size-[22px]", lg: "size-7" } as const;

function Mark({ look }: { look: Look }) {
  if (look === "done") return <Check className="size-3.5" strokeWidth={3} aria-hidden="true" />;
  if (look === "next" || look === "planned") return <i className="size-1.5 rounded-full bg-current" />;
  return look === "needs_me" ? <span aria-hidden="true">!</span> : null;
}

export function Glyph({ look, n, size = "md", className }: { look: Look; n?: number; size?: keyof typeof SIZE_CLASS; className?: string }) {
  return (
    <span
      role="img"
      aria-label={LOOK_WORD[look]}
      className={cn(
        "grid shrink-0 place-items-center rounded-full border-[1.5px] font-mono text-caption leading-none font-semibold tabular-nums",
        SIZE_CLASS[size],
        LOOK_CLASS[look],
        className
      )}
    >
      {size === "sm" ? null : n !== undefined ? n : <Mark look={look} />}
    </span>
  );
}
