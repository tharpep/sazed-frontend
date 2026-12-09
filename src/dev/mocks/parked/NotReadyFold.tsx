import type { ReactNode } from "react";
import { ChevronDown } from "lucide-react";

import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { cn } from "@/lib/utils";

export function NotReadyFold({
  count,
  defaultOpen,
  className,
  children,
}: {
  count: number;
  defaultOpen: boolean;
  className?: string;
  children: ReactNode;
}) {
  return (
    <Collapsible defaultOpen={defaultOpen} className="grid gap-1.5">
      <CollapsibleTrigger
        className={cn(
          "group flex min-h-11 w-full items-center gap-1.5 rounded-lg px-1 text-left text-meta text-muted transition-colors hover:bg-surface hover:text-ink desk:min-h-8",
          className
        )}
      >
        {count} more not ready
        <ChevronDown aria-hidden="true" className="size-3.5 transition-transform group-data-[panel-open]:rotate-180" />
      </CollapsibleTrigger>
      <CollapsibleContent>{children}</CollapsibleContent>
    </Collapsible>
  );
}
