import { useState } from "react";

import type { Buzz, BuzzKind, KindGroup } from "@/api/buzzes";
import { EmptyState, ListMore, ListRow, Note, SectionHead } from "@/components/system";
import { Button } from "@/components/ui/button";

import { BuzzRow } from "./BuzzRow";
import { clock } from "./clock";
import { KindPanel } from "./KindPanel";
import { MutedList } from "./MutedList";
import { ruleText } from "./rule";
import { useBuzzes, type BuzzesState } from "./useBuzzes";

const TAP = "h-11 desk:h-8";
const SHOWN = 5;
const GROUP = "flex flex-col divide-y divide-line overflow-hidden rounded-lg border border-line bg-surface";
type Shown = KindGroup | "yours";
const GROUPS: [Shown, string][] = [
  ["needs", "Something needs you"],
  ["broke", "Something broke"],
  ["date", "A date is close"],
  ["yours", "You turned on"],
  ["never", "Doesn't buzz"],
];

export function BuzzesPage() {
  const state = useBuzzes();
  const [picked, setPicked] = useState<string | null>(null);
  const [panel, setPanel] = useState(false);
  const { buzzes } = state;
  const now = new Date();
  const shared = { kinds: buzzes?.kinds ?? [], state, now };
  const waitsForMorning = (buzz: Buzz) => buzzes?.quiet_until != null && !buzzes.kinds.find((kind) => kind.id === buzz.kind)?.at_night;
  const morning = buzzes?.waiting.filter(waitsForMorning) ?? [];
  const sending = buzzes?.waiting.filter((buzz) => !waitsForMorning(buzz)) ?? [];
  const listed = new Set(buzzes && [...buzzes.waiting, ...buzzes.held, ...buzzes.buzzed, ...buzzes.kinds].map((item) => item.id));
  const adrift = new Set(Object.entries(state.problems).flatMap(([key, problem]) => (listed.has(key) ? [] : [problem.text])));
  return (
    <div className="flex h-full min-h-0 flex-col bg-bg">
      <p role="status" className="sr-only">
        {state.said}
      </p>
      <div className="@container min-h-0 flex-1 overflow-y-auto">
        <div className="flex w-full max-w-5xl flex-col gap-5 px-4 py-4 pb-[calc(2rem+var(--view-strip-space,0px)+var(--capture-space,0px))] md:px-8">
          {state.failed && !buzzes && (
            <div className="flex flex-col items-start gap-3">
              <Note tone="err" lead="Couldn't load this." role="alert" className="w-full">
                Sazed didn't answer.
              </Note>
              <Button variant="outline" className={TAP} onClick={() => void state.load()}>
                Try again
              </Button>
            </div>
          )}
          {!state.failed && !buzzes && <Loading />}
          {buzzes && (
            <>
              <div className="flex flex-col gap-1">
                <p className="max-w-prose text-body text-ink-2">
                  {buzzes.quiet_until && <strong className="font-medium text-ink">Quiet until {buzzes.quiet_until}. </strong>}
                  {ruleText(buzzes.kinds)}
                </p>
                <div className="flex min-h-11 items-center justify-between gap-3 desk:min-h-8 desk:justify-start">
                  <span role="status" className={`text-meta ${state.failed ? "text-warn" : "text-muted-foreground"}`}>
                    {statusLine(state, now)}
                  </span>
                  <Button variant="ghost" className={TAP} disabled={state.refreshing || state.busy} onClick={() => void state.refresh()}>
                    {state.failed ? "Try again" : "Refresh"}
                  </Button>
                </div>
                {[...adrift].map((text) => (
                  <p key={text} className="text-meta text-warn">
                    {text}
                  </p>
                ))}
              </div>
              <MutedList kinds={buzzes.kinds} state={state} />
              <div className="grid items-start gap-6 @[800px]:grid-cols-[minmax(0,1fr)_340px] @[800px]:gap-8">
                <div className="flex min-w-0 flex-col gap-6">
                  {sending.length > 0 && <Section title="Waiting to be sent" rows={sending} {...shared} empty="" />}
                  {morning.length > 0 && <Section title="Will buzz at 07:00" rows={morning} {...shared} empty="" />}
                  <Section title="Held back this week" rows={buzzes.held} {...shared} empty="Nothing was held back this week." />
                  <Section title="Buzzed this week" rows={buzzes.buzzed} {...shared} empty="Nothing buzzed this week." />
                </div>
                <Kinds
                  kinds={buzzes.kinds}
                  problems={state.problems}
                  inPanel={panel ? picked : null}
                  onPick={(id) => {
                    state.forget(id);
                    setPicked(id);
                    setPanel(true);
                  }}
                />
              </div>
            </>
          )}
        </div>
      </div>
      <KindPanel kind={buzzes?.kinds.find((k) => k.id === picked) ?? null} open={panel} state={state} onClose={() => setPanel(false)} />
    </div>
  );
}

function statusLine(state: BuzzesState, now: Date): string {
  if (state.busy) return "Saving";
  if (state.refreshing) return "Refreshing";
  const from = state.loadedAt ? clock(state.loadedAt, now) : "";
  return state.failed ? `Sazed didn't answer. This is from ${from}.` : `Updated ${from}`;
}

interface SectionProps {
  title: string;
  rows: Buzz[];
  kinds: BuzzKind[];
  state: BuzzesState;
  now: Date;
  empty: string;
}

function Section({ title, rows, kinds, state, now, empty }: SectionProps) {
  const [all, setAll] = useState(false);
  const shown = all ? rows : rows.filter((buzz, i) => i < SHOWN || state.problems[buzz.id]);
  return (
    <section className="flex min-w-0 flex-col gap-2">
      <SectionHead title={title} count={rows.filter((buzz) => !(buzz.state === "waiting" && buzz.corrected)).length} />
      {rows.length === 0 ? (
        <EmptyState title={empty} />
      ) : (
        <div className={GROUP}>
          {shown.map((buzz) => (
            <BuzzRow key={buzz.id} buzz={buzz} kind={kinds.find((k) => k.id === buzz.kind)} state={state} now={now} />
          ))}
          {rows.length > shown.length && <ListMore flush count={rows.length - shown.length} onClick={() => setAll(true)} />}
        </div>
      )}
    </section>
  );
}

interface KindsProps {
  kinds: BuzzKind[];
  problems: BuzzesState["problems"];
  inPanel: string | null;
  onPick: (id: string) => void;
}

function Kinds({ kinds, problems, inPanel, onPick }: KindsProps) {
  const failure = (id: string) => (id !== inPanel && !problems[id]?.card ? problems[id]?.text : undefined);
  const groupOf = (kind: BuzzKind): Shown => {
    if (!kind.on) return "never";
    return kind.group === "never" ? "yours" : kind.group;
  };
  return (
    <section className="flex min-w-0 flex-col gap-4">
      <SectionHead title="What buzzes" />
      {GROUPS.map(([group, title]) => {
        const rows = kinds.filter((kind) => groupOf(kind) === group);
        return (
          rows.length > 0 && (
            <div key={group} className="flex flex-col gap-1.5">
              <h3 className="px-0.5 text-meta text-muted-foreground">{title}</h3>
              <div className={GROUP}>
                {rows.map((kind) => (
                  <ListRow
                    key={kind.id}
                    flush
                    wrap
                    title={kind.name}
                    detail={
                      <span className="flex flex-col gap-0.5">
                        <span className={`text-meta ${kind.muted_at ? "text-warn" : "text-ink-2"}`}>{kind.when}</span>
                        {failure(kind.id) && <span className="text-meta text-warn">{failure(kind.id)}</span>}
                      </span>
                    }
                    onClick={() => onPick(kind.id)}
                  />
                ))}
              </div>
            </div>
          )
        );
      })}
    </section>
  );
}

function Loading() {
  return (
    <div className={GROUP}>
      <span role="status" className="sr-only">
        Loading what buzzed
      </span>
      {[0, 1, 2, 3, 4].map((row) => (
        <div key={row} aria-hidden="true" className="flex h-[84px] flex-col justify-center gap-2 px-4">
          <span className="h-3 w-2/5 rounded bg-raised" />
          <span className="h-2.5 w-3/5 rounded bg-raised" />
        </div>
      ))}
    </div>
  );
}
