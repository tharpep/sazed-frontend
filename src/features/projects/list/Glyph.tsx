import { Check, ChevronRight } from "lucide-react";

import { cn } from "@/lib/utils";

export type Mark = "done" | "moving" | "yours" | "stopped" | "none" | "next";

const MARK_CLASS: Record<Mark, string> = {
  done: "border-ok bg-ok text-surface",
  moving: "border-primary bg-[linear-gradient(90deg,var(--color-primary)_50%,var(--color-surface)_50%)]",
  yours: "border-warn bg-[linear-gradient(90deg,var(--color-warn)_50%,var(--color-surface)_50%)]",
  stopped: "border-muted-foreground bg-[linear-gradient(90deg,var(--muted-foreground)_50%,var(--color-surface)_50%)]",
  none: "border-dashed border-muted-foreground",
  next: "border-ink-2 bg-surface text-ink",
};

export function Glyph({ mark, large, className }: { mark: Mark; large?: boolean; className?: string }) {
  const icon = large ? "size-4" : "size-2.5";
  return (
    <span
      aria-hidden="true"
      className={cn(
        "grid shrink-0 place-items-center rounded-full border-[1.5px]",
        large ? "size-7" : "size-4",
        MARK_CLASS[mark],
        className
      )}
    >
      {mark === "done" && <Check className={icon} strokeWidth={3} />}
      {mark === "next" && <ChevronRight className={icon} strokeWidth={3} />}
    </span>
  );
}
