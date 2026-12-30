import { useState } from "react";

import type { BuzzKind } from "@/api/buzzes";
import { Button } from "@/components/ui/button";

import type { BuzzesState } from "./useBuzzes";

const TAP = "h-11 desk:h-8";

function said(kind: BuzzKind): string {
  if (kind.muted_at) return "You left the last 3 alone, so these are held back for now.";
  return kind.on ? "Buzzes again from now on." : "Held back for good. You can change it under What buzzes.";
}

export function MutedList({ kinds, state }: { kinds: BuzzKind[]; state: BuzzesState }) {
  const [seen, setSeen] = useState<string[]>([]);
  const fresh = kinds.filter((kind) => kind.muted_at && !seen.includes(kind.id)).map((kind) => kind.id);
  if (fresh.length > 0) setSeen([...seen, ...fresh]);
  const rows = kinds.filter((kind) => kind.muted_at || seen.includes(kind.id));
  if (rows.length === 0) return null;
  return (
    <section aria-label="Muted itself" className="flex flex-col divide-y divide-line overflow-hidden rounded-lg border border-line bg-surface">
      {rows.map((kind) => {
        const muted = kind.muted_at !== null;
        return (
          <div key={kind.id} className="flex flex-col gap-3 px-4 py-3 desk:flex-row desk:items-center desk:justify-between">
            <div className="flex min-h-14 flex-col gap-0.5 desk:min-h-0">
              <span className="text-body font-medium text-ink">{kind.name}
                {muted && ": muted itself"}</span>
              <span role={muted ? undefined : "status"} className="text-meta text-ink-2">
                {said(kind)}
              </span>
              {state.problem?.key === kind.id && (
                <span role="alert" className="text-meta text-warn">
                  {state.problem.text}
                </span>
              )}
            </div>
            <div className="flex gap-2">
              {!muted ? (
                <Button variant="outline" className={TAP} disabled={state.busy} aria-label={`Undo: ${kind.name}`} onClick={() => void state.change(kind.id, { muted: true })}>
                  Undo
                </Button>
              ) : (
                <>
                  <Button variant="outline" className={TAP} disabled={state.busy} aria-label={`Leave muted: ${kind.name}`} onClick={() => void state.change(kind.id, { on: false })}>
                    Leave muted
                  </Button>
                  <Button variant="outline" className={TAP} disabled={state.busy} aria-label={`Buzz again: ${kind.name}`} onClick={() => void state.change(kind.id, { on: true })}>
                    Buzz again
                  </Button>
                </>
              )}
            </div>
          </div>
        );
      })}
    </section>
  );
}
