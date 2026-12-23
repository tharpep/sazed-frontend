import { ChevronDown } from "lucide-react";

import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { cn } from "@/lib/utils";
import { CardRow, CardTile, type CardView } from "./BoardCards";

export function NotReadyFold({
  cards,
  layout,
  acting,
  defaultOpen = false,
}: {
  cards: readonly CardView[];
  layout: "list" | "column";
  acting: boolean;
  defaultOpen?: boolean;
}) {
  const list = layout === "list";
  return (
    <Collapsible defaultOpen={defaultOpen} className="grid gap-1.5">
      <CollapsibleTrigger
        className={cn(
          "group flex min-h-11 w-full items-center gap-1.5 rounded-lg px-1 text-left text-meta text-muted-foreground transition-colors hover:bg-surface hover:text-ink desk:min-h-8",
          list && "pl-9"
        )}
      >
        {cards.length} more not ready
        <ChevronDown aria-hidden="true" className="size-3.5 transition-transform group-data-[panel-open]:rotate-180" />
      </CollapsibleTrigger>
      <CollapsibleContent className={cn(list ? "divide-y divide-line" : "grid gap-1.5")}>
        {cards.map((c) => (list ? <CardRow key={c.key} card={c} acting={acting} /> : <CardTile key={c.key} card={c} acting={acting} />))}
      </CollapsibleContent>
    </Collapsible>
  );
}
