import { useState } from "react";

import type { Buzz, BuzzKind } from "@/api/buzzes";
import { ListRow } from "@/components/system";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

import { clock } from "./clock";
import type { BuzzesState } from "./useBuzzes";

const TAP = "h-11 desk:h-8";
const LONG_TITLE = 40;

const FIX: Record<Buzz["state"], string> = { waiting: "Seen", held: "Should buzz", buzzed: "Shouldn't buzz" };

interface BuzzRowProps {
  buzz: Buzz;
  kind: BuzzKind | undefined;
  state: BuzzesState;
  now: Date;
}

export function BuzzRow({ buzz, kind, state, now }: BuzzRowProps) {
  const fix = FIX[buzz.state];
  const [unfolded, setUnfolded] = useState(false);
  const folds = buzz.message !== "" || buzz.title.length > LONG_TITLE;
  const toggles = !buzz.open && !buzz.url && folds;
  const problem = state.problems[buzz.id]?.text;
  const tap = async () => {
    if (buzz.open) {
      const outcome = await state.open(buzz);
      if (outcome === "dropped") return;
      if (outcome === "failed") {
        setUnfolded(folds);
        if (!folds) return;
      }
    } else if (buzz.url) {
      window.open(buzz.url, "_blank", "noopener,noreferrer");
      setUnfolded(folds);
    } else {
      setUnfolded(!unfolded);
      if (unfolded) return;
    }
    state.opened(buzz);
  };
  return (
    <ListRow
      flush
      wrap
      title={<span className={cn("[overflow-wrap:anywhere]", !unfolded && "line-clamp-2")}>{buzz.title}</span>}
      detail={
        <span className="flex flex-col gap-0.5 text-meta text-ink-2">
          <span>{buzz.why}</span>
          <span className="text-caption text-muted-foreground">
            {kind && `${kind.name} · `}
            {clock(buzz.at, now)}
            {buzz.times > 1 && ` · ${buzz.times} times`}
            {state.opening === buzz.id && " · Opening"}
          </span>
          {unfolded && buzz.message && (
            <span className="relative z-10 cursor-text whitespace-pre-line text-ink select-text [overflow-wrap:anywhere]">{buzz.message}</span>
          )}
          {buzz.corrected && <span>{buzz.corrected}</span>}
          {problem && <span className="text-warn">{problem}</span>}
        </span>
      }
      expanded={toggles ? unfolded : unfolded || undefined}
      onClick={buzz.open || buzz.url || folds ? () => void tap() : undefined}
      action={
        buzz.can_correct ? (
          <Button
            variant="outline"
            className={TAP}
            disabled={state.busy}
            aria-label={`${buzz.corrected ? "Undo" : fix}: ${buzz.title}`}
            onClick={() => void (buzz.corrected ? state.undo(buzz) : state.correct(buzz))}
          >
            {buzz.corrected ? "Undo" : fix}
          </Button>
        ) : (
          <span />
        )
      }
    />
  );
}
