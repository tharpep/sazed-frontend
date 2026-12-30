import { useState } from "react";

import type { Back, Day, Returns } from "@/api/returns";
import { DetailPanel } from "@/components/shell/DetailPanel";
import { Button } from "@/components/ui/button";

import { backToday, lower, shortDay, whyText } from "./returns";
import type { ReturnsState } from "./useReturns";
import { WhenPicker } from "./WhenPicker";

const TAP = "h-11 desk:h-8";

interface BackPanelProps {
  state: ReturnsState;
  today: Day;
  open: boolean;
  onClose: () => void;
  onOpenNote: (path: string) => void;
  onAll: () => void;
}

export function BackPanel({ state, today, open, onClose, onOpenNote, onAll }: BackPanelProps) {
  const [held, setHeld] = useState<Back[] | null>(null);
  if (!open && held !== null) setHeld(null);
  if (open && held === null && state.returns) setHeld(backToday(state.returns, today));
  const items = held ?? [];
  const waiting = state.returns ? backToday(state.returns, today) : [];
  return (
    <DetailPanel
      open={open}
      title="Back today"
      description={waiting.length === 0 ? "Nothing is left" : waiting.length === 1 ? "1 thing" : `${waiting.length} things`}
      onClose={onClose}
      footer={
        <Button variant="outline" className={TAP} onClick={onAll}>
          See everything coming back
        </Button>
      }
    >
      <ul className="flex flex-col divide-y divide-line">
        {items.map((item) => (
          <BackItem key={item.key} item={waiting.find((w) => w.key === item.key) ?? item} state={state} today={today} here={isHere(item, waiting, state.returns)} onOpenNote={onOpenNote} />
        ))}
      </ul>
    </DetailPanel>
  );
}

const isHere = (item: Back, waiting: Back[], returns: Returns | null) => returns === null || waiting.some((w) => w.key === item.key);

interface BackItemProps {
  item: Back;
  state: ReturnsState;
  today: Day;
  here: boolean;
  onOpenNote: (path: string) => void;
}

function BackItem({ item, state, today, here, onOpenNote }: BackItemProps) {
  const [picking, setPicking] = useState(false);
  const [outcome, setOutcome] = useState<string | null>(null);
  const fixed = item.kind === "routine" && item.rhythm.from !== "done" ? item : null;

  return (
    <li className="flex flex-col gap-2 py-4 first:pt-0">
      <div className="flex flex-col gap-0.5">
        <h3 className={`text-body font-medium wrap-anywhere ${here ? "text-ink" : "text-muted-foreground"}`}>{item.title}</h3>
        {here && <p className="text-meta text-ink-2">{whyText(item, today)}</p>}
        {item.kind === "note" && item.excerpt && here && (
          <p className="mt-1 line-clamp-3 text-meta wrap-anywhere whitespace-pre-line text-ink-2">{item.excerpt}</p>
        )}
      </div>
      {!here ? (
        <div className="flex min-h-11 items-center gap-2 desk:min-h-8">
          <span className="min-w-0 flex-1 text-meta text-ink-2">{outcome}</span>
          <Button variant="outline" className={TAP} disabled={state.busy} aria-label={`Undo: ${item.title}`} onClick={() => void state.undo(item.key)}>
            Undo
          </Button>
        </div>
      ) : picking ? (
        <WhenPicker
          today={today}
          disabled={state.busy}
          onCancel={() => setPicking(false)}
          onPick={(on) => {
            setOutcome(`Back ${lower(shortDay(on, today))}`);
            void state.later(item, on).then((ok) => ok && setPicking(false));
          }}
        />
      ) : (
        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            className={TAP}
            disabled={state.busy}
            aria-label={`Done: ${item.title}`}
            onClick={() => {
              setOutcome("Done");
              void state.done(item);
            }}
          >
            Done
          </Button>
          {fixed ? (
            <Button
              variant="outline"
              className={TAP}
              disabled={state.busy}
              onClick={() => {
                setOutcome("Skipped this time");
                void state.skip(fixed);
              }}
            >
              Skip this one
            </Button>
          ) : (
            <Button variant="outline" className={TAP} disabled={state.busy} onClick={() => setPicking(true)}>
              Later
            </Button>
          )}
          {item.kind === "note" && (
            <>
              <Button
                variant="outline"
                className={TAP}
                disabled={state.busy}
                onClick={() => {
                  setOutcome("Dropped. The note stays in Notes");
                  void state.drop(item);
                }}
              >
                Drop
              </Button>
              <Button variant="ghost" className={TAP} onClick={() => onOpenNote(item.path)}>
                Open note
              </Button>
            </>
          )}
        </div>
      )}
      {state.problem?.key === item.key && <p role="alert" className="text-meta text-warn">{state.problem.text}</p>}
    </li>
  );
}
