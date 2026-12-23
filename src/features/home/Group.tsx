import type { ReactNode } from "react";
import { ChevronRight } from "lucide-react";

import { cn } from "@/lib/utils";

/**
 * A section with nothing to fold, drawn like a closed Fold without its chevron. It keeps the stored
 * open state untouched, so the section returns as the user left it once it has rows again.
 */
export function StillLine({ title, text }: { title: string; text: ReactNode }) {
  return (
    <div className="flex min-h-11 items-center gap-2 rounded-lg border border-line bg-surface px-3 desk:min-h-10 md:px-4">
      <span className="text-body font-medium text-ink">{title}</span>
      <span className="min-w-0 truncate text-meta text-muted-foreground">{text}</span>
    </div>
  );
}

/** A link out of Home into a list elsewhere; 44px tall on phones without growing the heading. */
export function MoreLink({ onClick, children, className }: { onClick: () => void; children: ReactNode; className?: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "inline-flex items-center gap-0.5 text-meta font-normal text-muted-foreground transition-colors hover:text-ink max-sm:-my-2 max-sm:min-h-11 max-sm:px-1",
        className
      )}
    >
      {children}
      <ChevronRight className="size-3.5 shrink-0" aria-hidden="true" />
    </button>
  );
}
