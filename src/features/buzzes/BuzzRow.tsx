import { useState } from "react";

import type { Buzz, BuzzKind } from "@/api/buzzes";
import { ListRow } from "@/components/system";
import { Button } from "@/components/ui/button";

import { clock } from "./clock";
import type { BuzzesState } from "./useBuzzes";

const TAP = "h-11 desk:h-8";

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
  const tap = () => {
    if (buzz.open) void state.open(buzz);
    else if (buzz.url) window.open(buzz.url, "_blank", "noopener,noreferrer");
    else setUnfolded(!unfolded);
  };
  return (
    <ListRow
      flush
      wrap
      title={<span className="line-clamp-2">{buzz.title}</span>}
      detail={
        <span className="flex flex-col gap-0.5 text-meta text-ink-2">
          <span>{buzz.why}</span>
          <span className="text-caption text-muted-foreground">
            {kind && `${kind.name} · `}
            {clock(buzz.at, now)}
            {buzz.times > 1 && ` · ${buzz.times} times`}
          </span>
          {unfolded && <span className="whitespace-pre-line text-ink">{buzz.message}</span>}
          {buzz.corrected && <span role="status">{buzz.corrected}</span>}
          {state.problem?.key === buzz.id && (
            <span role="alert" className="text-warn">
              {state.problem.text}
            </span>
          )}
        </span>
      }
      onClick={buzz.open || buzz.url || buzz.message ? tap : undefined}
      action={
        buzz.can_correct && (
          <Button
            variant="outline"
            className={TAP}
            disabled={state.busy}
            aria-label={`${buzz.corrected ? "Undo" : fix}: ${buzz.title}`}
            onClick={() => void (buzz.corrected ? state.undo(buzz) : state.correct(buzz))}
          >
            {buzz.corrected ? "Undo" : fix}
          </Button>
        )
      }
    />
  );
}
