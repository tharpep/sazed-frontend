import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

import { Glyph, type Mark } from "./Glyph";
import { openLineCard } from "./openLineCard";

const LINE_CLASS =
  "grid min-w-0 grid-cols-[1rem_minmax(0,1fr)_auto] content-center items-start gap-x-[9px] gap-y-0 text-left @min-[44rem]:grid-cols-[minmax(0,1fr)]";

const BUTTON_CLASS =
  "relative z-10 h-auto w-full max-w-full shrink justify-normal rounded-md border-0 p-0 font-normal whitespace-normal hover:bg-transparent hover:underline hover:decoration-muted-foreground hover:underline-offset-3 active:not-aria-[haspopup]:translate-y-0 phone:min-h-11 pointer-coarse:min-h-11 @min-[44rem]:w-fit";

interface LineCellProps {
  label: string;
  mark: Mark;
  text: string;
  note?: string;
  said?: string;
  moving?: boolean;
  cardId: string | null;
}

export function LineCell({ label, mark, text, note, said, moving, cardId }: LineCellProps) {
  const body = (
    <>
      <Glyph mark={mark} className="mt-0.5 @min-[44rem]:hidden" />
      <span className="line-clamp-2 min-w-0 text-body text-ink [overflow-wrap:anywhere] phone:line-clamp-3">
        <span className="sr-only">{label}: </span>
        {text}
        {said && <span className="sr-only">, {said}</span>}
      </span>
      {note && (
        <span
          className={cn(
            "text-meta leading-5 whitespace-nowrap text-muted-foreground tabular-nums @min-[44rem]:leading-[18px] @min-[44rem]:whitespace-normal",
            moving && "text-primary"
          )}
        >
          {note}
        </span>
      )}
    </>
  );
  return cardId ? (
    <Button variant="ghost" onClick={() => openLineCard(cardId)} className={cn(LINE_CLASS, BUTTON_CLASS)}>
      {body}
    </Button>
  ) : (
    <div className={LINE_CLASS}>{body}</div>
  );
}
