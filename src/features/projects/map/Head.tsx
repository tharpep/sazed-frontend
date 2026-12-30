import type { ReactNode } from "react";
import { ChevronLeft } from "lucide-react";

import { Button } from "@/components/ui/button";
import { ago } from "@/features/automations/format";
import { cn } from "@/lib/utils";

const PILL_CLASS = "h-11 rounded-full px-3 text-meta font-normal desk:h-9";
const WARN_CLASS = "max-w-full border-warn/45 bg-warn/10 font-medium text-warn hover:bg-warn/15";

interface HeadProps {
  title: string;
  summary?: string;
  savedAt?: string | null;
  moved?: ReactNode;
  needs?: { text: string; warn: boolean; open: () => void } | null;
  extra?: ReactNode;
  onBack?: () => void;
  onLists: () => void;
  onEdit: () => void;
}

export function Head({ title, summary, savedAt, moved, needs, extra, onBack, onLists, onEdit }: HeadProps) {
  return (
    <header className="flex min-h-11 flex-wrap items-center gap-x-3.5 gap-y-1">
      <div className={cn("flex min-w-0 items-center gap-1", extra ? "@max-[720px]:flex-1" : "@max-[720px]:w-full")}>
        {onBack && (
          <Button variant="ghost" size="icon" aria-label="Back to projects" onClick={onBack} className="-ml-3 size-11 desk:-ml-2 desk:size-8">
            <ChevronLeft aria-hidden="true" />
          </Button>
        )}
        <h2 className="min-w-0 text-heading font-semibold tracking-tight [overflow-wrap:anywhere]">{title}</h2>
      </div>
      {extra && <div className="-mr-2 hidden shrink-0 @max-[720px]:block">{extra}</div>}
      {(summary || savedAt || moved) && (
        <p className="min-w-0 text-body text-ink-2 [overflow-wrap:anywhere] @max-[720px]:w-full">
          {summary}
          {moved}
          {!moved && savedAt && <span className="ml-1.5 text-meta whitespace-nowrap text-muted-foreground @max-[720px]:ml-0 @max-[720px]:block">Updated {ago(savedAt)}</span>}
        </p>
      )}
      <div className="ml-auto flex max-w-full flex-wrap gap-2 @max-[720px]:ml-0 @max-[720px]:w-full">
        {needs && (
          <Button variant="outline" onClick={needs.open} className={cn(PILL_CLASS, needs.warn && WARN_CLASS)}>
            <span className="truncate">{needs.text}</span>
          </Button>
        )}
        <Button variant="outline" onClick={onLists} className={PILL_CLASS}>
          As lists
        </Button>
        <Button variant="outline" onClick={onEdit} className={PILL_CLASS}>
          Edit
        </Button>
        {extra && <div className="@max-[720px]:hidden">{extra}</div>}
      </div>
    </header>
  );
}
