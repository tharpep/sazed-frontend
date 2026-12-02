import type { ReactNode } from "react";
import { ChevronRight } from "lucide-react";

import { Fold } from "@/components/system";
import { cn } from "@/lib/utils";

import type { FoldState } from "./folds";

interface GroupProps {
  name: string;
  count: number | null;
  empty: string;
  /** Quiet words after the count in the header; nothing tappable, since the header is the fold's button. */
  note?: ReactNode;
  /** A link out, under the rows. */
  action?: ReactNode;
  fold: FoldState;
  children?: ReactNode;
}

/** One of Home's sections: a fold with its count, or one still line while it is loading or empty. */
export function Group({ name, count, empty, note, action, fold, children }: GroupProps) {
  if (!count) {
    return (
      <section aria-label={name} className="min-w-0">
        <StillLine title={name} text={count === 0 ? empty : "…"} />
      </section>
    );
  }
  return (
    <section aria-label={name} className="min-w-0">
      <Fold
        title={name}
        summary={
          <>
            <span className="tabular-nums">{count}</span>
            {note && <span className="font-sans"> · {note}</span>}
          </>
        }
        open={fold.open}
        onOpenChange={fold.onOpenChange}
      >
        {children}
        {action && <div className="flex justify-end pt-1">{action}</div>}
      </Fold>
    </section>
  );
}

/**
 * A section with nothing to fold, drawn like a closed Fold without its chevron. It keeps the stored
 * open state untouched, so the section returns as the user left it once it has rows again.
 */
export function StillLine({ title, text }: { title: string; text: ReactNode }) {
  return (
    <div className="flex min-h-11 items-center gap-2 rounded-lg border border-line bg-surface px-3 desk:min-h-10 md:px-4">
      <span className="text-body font-medium text-ink">{title}</span>
      <span className="min-w-0 truncate text-meta text-muted">{text}</span>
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
        "inline-flex items-center gap-0.5 text-meta font-normal text-muted transition-colors hover:text-ink max-sm:-my-2 max-sm:min-h-11 max-sm:px-1",
        className
      )}
    >
      {children}
      <ChevronRight className="size-3.5 shrink-0" aria-hidden="true" />
    </button>
  );
}
