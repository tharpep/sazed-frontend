import { useRef, useState } from "react";
import { Plus } from "lucide-react";

import type { Day, NoteBack, Routine } from "@/api/returns";
import { ToolsRow } from "@/components/shell/ToolsRow";
import { EmptyState, ListMore, ListRow, Note, SectionHead } from "@/components/system";
import { Button } from "@/components/ui/button";
import { staleText } from "@/features/home/morning";
import { localDay } from "@/features/home/swaps";
import { requestNote } from "@/features/notes/noteRequest";
import { cn } from "@/lib/utils";

import { Missing } from "./Missing";
import { byNext, bySoonest, isBack, lastText, left, lower, rhythmText, shortDay, whenText } from "./returns";
import { draftOf, NEW_DRAFT, RoutinePanel, type Draft } from "./RoutinePanel";
import { NEW_ROUTINE, useReturns, type ReturnsState, type Said } from "./useReturns";

const TAP = "h-11 desk:h-8";
const NOTES_SHOWN = 6;
const GROUP = "flex flex-col divide-y divide-line overflow-hidden rounded-lg border border-line bg-surface";

export function ReturnsPage() {
  const state = useReturns();
  const [edited, setEdited] = useState<Routine | null>(null);
  const [panel, setPanel] = useState(false);
  const shownForm = useRef(NEW_ROUTINE);
  const [unsent, setUnsent] = useState<Record<string, Draft>>({});
  const [order, setOrder] = useState<string[] | null>(null);
  const today = localDay(new Date());
  const { returns } = state;
  const editing = edited?.key ?? NEW_ROUTINE;
  const current = returns?.routines.find((r) => r.key === editing);
  const stoppedElsewhere = edited !== null && !current && !state.acted.some((s) => s.key === editing);

  if (returns && order === null) setOrder(byNext(returns.routines).map((r) => r.key));
  const place = (r: Routine) => {
    const at = order?.indexOf(r.key) ?? -1;
    return at < 0 ? Number.MAX_SAFE_INTEGER : at;
  };
  const routines = returns ? byNext(returns.routines).sort((a, b) => place(a) - place(b)) : [];

  const rows: (Routine | Said)[] = [...routines];
  for (const said of state.acted) {
    const at = order?.indexOf(said.key) ?? -1;
    if (at >= 0 && !routines.some((r) => r.key === said.key)) rows.splice(at, 0, said);
  }

  const edit = (routine: Routine | null) => {
    state.forgetProblem();
    if (routine && unsent[routine.key] && unsent[routine.key].rev !== routine.rev) setUnsent(({ [routine.key]: _old, ...rest }) => rest);
    setEdited(routine);
    shownForm.current = routine?.key ?? NEW_ROUTINE;
    setPanel(true);
  };
  const closeThis = () => {
    if (shownForm.current === editing) setPanel(false);
  };

  return (
    <div className="flex h-full min-h-0 flex-col bg-bg">
      <div className="@container min-h-0 flex-1 overflow-y-auto">
        <div className="flex w-full max-w-5xl flex-col px-4 py-4 pb-[calc(2rem+var(--view-strip-space,0px)+var(--capture-space,0px))] md:px-8">
          <ToolsRow action={{ label: "Add a routine", icon: Plus, onClick: () => edit(null) }} />
          {state.failed && returns === null && (
            <div className="flex flex-col items-start gap-3">
              <Note tone="err" lead="Couldn't load what comes back." role="alert" className="w-full">
                Neither your notes nor your routines answered.
              </Note>
              <Button variant="outline" className={TAP} onClick={() => void state.load()}>
                Try again
              </Button>
            </div>
          )}
          {!state.failed && returns === null && <Loading />}
          {returns && (
            <>
              {state.failed && state.loadedAt && (
                <Note tone="warn" role="status" className="mb-3">
                  {staleText(state.loadedAt, new Date())}
                </Note>
              )}
              <div className="grid items-start gap-6 @[800px]:grid-cols-[minmax(0,1fr)_320px] @[800px]:gap-8">
                <section className="flex min-w-0 flex-col gap-2">
                  <SectionHead title="Routines" count={state.missing.includes("routines") || state.loading.includes("routines") ? undefined : routines.length} />
                  {state.missing.includes("routines") ? (
                    <Missing half="routines" state={state} />
                  ) : state.loading.includes("routines") ? (
                    <Loading />
                  ) : rows.length === 0 ? (
                    <EmptyState title="No routines yet">
                      Things you do again and again, such as a water filter or the bins. Each one shows on Home when it is due.
                    </EmptyState>
                  ) : (
                    <div className={GROUP}>
                      {rows.map((r) =>
                        "rhythm" in r ? (
                          <RoutineRow key={r.key} routine={r} today={today} state={state} onOpen={() => edit(r)} />
                        ) : (
                          <StoppedRow key={r.key} said={r} state={state} />
                        )
                      )}
                    </div>
                  )}
                </section>
                <NotesBack state={state} notes={returns.notes} today={today} />
              </div>
            </>
          )}
        </div>
      </div>
      <RoutinePanel
        open={panel}
        routine={current ?? edited}
        stoppedElsewhere={stoppedElsewhere}
        draft={unsent[editing] ?? (edited ? draftOf(current ?? edited) : NEW_DRAFT)}
        today={today}
        state={state}
        onDraft={(draft) => setUnsent((all) => ({ ...all, [editing]: draft }))}
        onClose={() => setPanel(false)}
        onStopped={closeThis}
        onSaved={() => {
          setUnsent(({ [editing]: _saved, ...rest }) => rest);
          closeThis();
          setOrder(null);
        }}
      />
    </div>
  );
}

function StoppedRow({ said, state }: { said: Said; state: ReturnsState }) {
  return (
    <ListRow
      flush
      wrap
      title={<span className="font-normal text-ink-2">{said.text}</span>}
      detail={state.problem?.key === said.key ? <Failed text={state.problem.text} /> : undefined}
      action={
        <Button variant="outline" className={cn(TAP, "w-16")} disabled={state.busy} onClick={() => void state.undo(said)}>
          Undo
        </Button>
      }
    />
  );
}

const Failed = ({ text }: { text: string }) => (
  <span role="alert" className="text-meta text-warn">
    {text}
  </span>
);

interface RoutineRowProps {
  routine: Routine;
  today: Day;
  state: ReturnsState;
  onOpen: () => void;
}

function RoutineRow({ routine, today, state, onOpen }: RoutineRowProps) {
  const share = left(routine, today);
  const justDone = routine.ticked_today;
  const back = isBack(routine, today);
  return (
    <ListRow
      flush
      wrap
      onClick={onOpen}
      title={
        <span className="flex items-baseline gap-3">
          <span className="line-clamp-2 min-w-0 flex-1">{routine.title}</span>
          <span className={cn("shrink-0 text-meta tabular-nums", back ? "text-warn" : "font-normal text-ink-2")}>
            {whenText(routine, today)}
          </span>
        </span>
      }
      detail={
        <span className="flex flex-col gap-1.5 pt-1">
          <span
            role="meter"
            aria-label={`Time left: ${routine.title}`}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.round(share * 100)}
            className="block h-1.5 overflow-hidden rounded-full bg-raised"
          >
            <span
              className={cn("block h-full rounded-full transition-[width] duration-500 ease-out motion-reduce:transition-none", back ? "bg-warn" : "bg-ink-2/60")}
              style={{ width: `${share * 100}%` }}
            />
          </span>
          <span className="text-caption text-muted-foreground">
            {rhythmText(routine.rhythm)} · {lastText(routine, today)}
          </span>
          {state.problem?.key === routine.key && <Failed text={state.problem.text} />}
        </span>
      }
      action={
        <Button
          variant="outline"
          className={cn(TAP, "w-16")}
          disabled={state.busy}
          aria-label={justDone ? `Undo: ${routine.title}` : `Done: ${routine.title}`}
          onClick={() => void (justDone ? state.untick(routine) : state.done(routine))}
        >
          {justDone ? "Undo" : "Done"}
        </Button>
      }
    />
  );
}

function NotesBack({ state, notes, today }: { state: ReturnsState; notes: NoteBack[]; today: Day }) {
  const [all, setAll] = useState(false);
  const sorted = bySoonest(notes);
  const shown = all ? sorted : sorted.slice(0, NOTES_SHOWN);
  return (
    <section className="flex min-w-0 flex-col gap-2">
      <SectionHead title="Notes" count={state.missing.includes("notes") || state.loading.includes("notes") ? undefined : notes.length} />
      {state.missing.includes("notes") ? (
        <Missing half="notes" state={state} />
      ) : state.loading.includes("notes") ? (
        <Loading />
      ) : notes.length === 0 ? (
        <EmptyState title="No notes on their way back">Open a note and choose when to bring it back.</EmptyState>
      ) : (
        <div className={GROUP}>
          {shown.map((n) => (
            <ListRow
              key={n.key}
              flush
              wrap
              title={<span className="line-clamp-2">{n.title}</span>}
              description={`Saved ${lower(shortDay(n.saved, today))}`}
              meta={<span className={cn("text-meta", isBack(n, today) && "font-medium text-warn")}>{isBack(n, today) ? "Back now" : shortDay(n.on, today)}</span>}
              onClick={() => requestNote(n.path)}
            />
          ))}
          {sorted.length > shown.length && <ListMore flush count={sorted.length - shown.length} onClick={() => setAll(true)} />}
        </div>
      )}
    </section>
  );
}

function Loading() {
  return (
    <div className={GROUP}>
      <span role="status" className="sr-only">
        Loading what comes back
      </span>
      {[0, 1, 2, 3, 4].map((row) => (
        <div key={row} aria-hidden="true" className="flex h-[76px] flex-col justify-center gap-2 px-4">
          <span className="h-3 w-2/5 rounded bg-raised" />
          <span className="h-1.5 w-4/5 rounded bg-raised" />
        </div>
      ))}
    </div>
  );
}
