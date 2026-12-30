import { ChevronRight } from "lucide-react";

import type { NextLine } from "@/api/projects";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

import { actWords, isMine, isPlain } from "./model";
import { openLineCard } from "./openLineCard";

const BOX_CLASS =
  "relative z-10 mt-1.5 grid h-auto min-h-[52px] w-full min-w-0 shrink grid-cols-[minmax(0,1fr)_auto] content-center items-center justify-normal gap-x-2.5 gap-y-0 rounded-[10px] border py-1.5 pr-3.5 pl-3 text-left font-normal whitespace-normal active:not-aria-[haspopup]:translate-y-0 @min-[44rem]:mt-0 @min-[44rem]:min-h-12 @min-[44rem]:py-1 @min-[44rem]:pl-3.5";

const QUIET_CLASS = "border-line bg-surface hover:border-ink-2 hover:bg-surface";

const WARM_CLASS = "border-warn/45 bg-warn/9 hover:border-warn hover:bg-warn/9";

const TEXT_CLASS = "col-start-1 line-clamp-2 min-w-0 text-body font-medium text-ink [overflow-wrap:anywhere] phone:line-clamp-3";

const WORDS_CLASS = "col-start-1 min-w-0 text-meta";

interface NextCellProps {
  next: NextLine;
  more: number;
  elsewhere: string | null;
  onOpenProject: () => void;
}

export function NextCell({ next, more, elsewhere, onOpenProject }: NextCellProps) {
  const words = [actWords(next), more > 0 ? `and ${more} more` : null].filter(Boolean).join(" · ");
  const mine = isMine(next);
  const lines = (
    <>
      <span className={TEXT_CLASS}>
        <span className="sr-only">Next: </span>
        {next.text}
      </span>
      {(words || elsewhere) && (
        <span className={cn(WORDS_CLASS, mine ? "text-warn" : "text-muted-foreground")}>
          {words}
          {words && elsewhere && " · "}
          {elsewhere && <span className="text-warn">{elsewhere}</span>}
        </span>
      )}
    </>
  );
  if (isPlain(next))
    return <div className={cn(BOX_CLASS, "z-auto border-transparent")}>{lines}</div>;
  const { card_id: cardId } = next;
  return (
    <Button
      variant="outline"
      onClick={() => (cardId ? openLineCard(cardId) : onOpenProject())}
      className={cn(BOX_CLASS, mine ? WARM_CLASS : QUIET_CLASS)}
    >
      {lines}
      <ChevronRight
        aria-hidden="true"
        className={cn("col-start-2 row-span-2 row-start-1 size-4", mine ? "text-warn" : "text-muted-foreground")}
      />
    </Button>
  );
}
