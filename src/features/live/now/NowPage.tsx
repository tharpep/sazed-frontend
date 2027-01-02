import { useMemo, useRef, useState } from "react";
import { ChevronRight } from "lucide-react";

import type { LiveComputer, LivePayload } from "@/api/live";
import { DetailOnTopContext } from "@/components/shell/detailSlot";
import { EmptyState, Fold } from "@/components/system";
import { Button } from "@/components/ui/button";
import { CardSheet } from "@/features/backlog/CardSheet";
import { useIsMobile } from "@/hooks/useIsMobile";
import { cn } from "@/lib/utils";
import { useNavStore, type ItemRef } from "@/store/navStore";

import { secondsBetween, span } from "../format";
import { cardRef, LiveNavContext, openCardOverView, type LiveNav } from "../liveNav";
import { LIST_SOURCES, LiveStatus, newestByName, SILENT_AFTER_S, SOURCE_WORDS, Unreachable } from "../LivePanel";
import { Recent } from "../Recent";
import { Row, type KeptSteps } from "../RunningNow";
import { useLive } from "../useLive";
import { Frame, waitCount, type Clock, type Hands } from "./Frame";
import { framesOf, isIdle, pillsOf, quietProjects, stops, waitsOf, type ProjectFrame, type Wait } from "./model";
import { NowPanel, useTrail, type Target } from "./NowPanel";
import { openNeed } from "./openNeed";
import { useColumns, usePlaces } from "./usePlaces";
import { lacksMap, useWhole } from "./useWhole";

const PILL_CLASS = "h-11 rounded-full px-3 text-meta font-normal desk:h-9";
const WARN_CLASS = "max-w-full shrink desk:max-w-[26rem] border-warn/45 bg-warn/10 font-medium text-warn hover:bg-warn/15 hover:text-warn";

const inPlace: LiveNav = {
  openItem: (ref) => (ref.kind === "job" ? useNavStore.getState().openSheet(ref) : useNavStore.getState().openItem(ref)),
  openCard: openCardOverView,
  go: (hub, view) => useNavStore.getState().go(hub, view),
};

const MISSING_WORDS: Record<string, string> = { ...SOURCE_WORDS, projects: "your projects", confirmations: "confirmations" };

function waitingWords(waiting: number, known: boolean): string {
  if (waiting) return `${waiting} ${waiting === 1 ? "waits" : "wait"} for you`;
  return known ? "Nothing waits for you" : "Can't tell what waits";
}

function runWords(working: number, unheard: number, known: boolean): string {
  if (working) return `${working} working${unheard ? `, ${unheard} not heard from` : ""}`;
  if (unheard) return `${unheard} not heard from`;
  return known ? "Nothing is running" : "";
}

function Columns({ frames, hands, clock }: { frames: ProjectFrame[]; hands: Hands; clock: Clock }) {
  const box = useRef<HTMLDivElement>(null);
  const columns = usePlaces(frames, useColumns(box));
  return (
    <div ref={box} className="flex items-start gap-4">
      {columns.map((column, i) => (
        <div key={i} className="flex min-w-0 flex-1 flex-col gap-3 desk:gap-4">
          {column.map((f) => (
            <Frame key={f.slug} frame={f} hands={hands} clock={clock} />
          ))}
        </div>
      ))}
    </div>
  );
}

const openedWait = (sheet: ItemRef | undefined, waits: Wait[]) =>
  (sheet && waits.find((w) => w.need.ref.card_id && cardRef(w.need.ref.card_id).id === sheet.id)?.key) ?? null;

function silentIn(payload: LivePayload) {
  const computers = newestByName(payload.computers);
  return computers.filter((c) => secondsBetween(c.heard_at, Date.parse(payload.now)) > SILENT_AFTER_S);
}

const lostAmong = (silent: LiveComputer[]): Clock["isLost"] => (unit) => silent.some((c) => c.name === unit.computer);

export function NowPage() {
  const { payload: read, nowMs, failed, retry } = useLive();
  const { drawn: payload, stale } = useWhole(read);
  const isMobile = useIsMobile();
  const nav = useTrail();
  const sheet = useNavStore((s) => s.sheet["work:now"]);
  const [kept] = useState<KeptSteps>(() => new Map());
  const waits = useMemo(() => (payload ? waitsOf(payload) : []), [payload]);
  const frames = useMemo(() => (payload ? framesOf(payload, waits, lostAmong(silentIn(payload))) : []), [payload, waits]);

  if (!read || !payload)
    return failed ? <Unreachable retry={retry} /> : <p className="px-4 py-4 text-meta text-muted-foreground desk:px-7">Loading…</p>;

  const silent = silentIn(payload);
  const isLost = lostAmong(silent);
  const clock: Clock = { asOfMs: Date.parse(payload.now), nowMs, isLost, kept };
  const whole = !lacksMap(payload);
  const listed = !payload.degraded.some((name) => LIST_SOURCES.includes(name));

  const heard = payload.open.filter((u) => !isLost(u));
  const asking = heard.filter((u) => u.state === "needs_you");
  const working = heard.filter((u) => u.state === "working").length;
  const unheard = payload.open.filter((u) => isLost(u) && !isIdle(u)).length;
  const idle = payload.open.filter(isIdle);
  const blocking = waits.filter(stops);
  const stopped = blocking.length + asking.length;
  const stuck = waits.filter((w) => w.need.look?.includes("not_live"));
  const pills = pillsOf(waits);
  const quiet = quietProjects(payload, frames);
  const missing = read.degraded.map((name) => MISSING_WORDS[name] ?? name).join(", ");

  const top = nav.trail[nav.trail.length - 1];
  const handsFor = (go: (target: Target) => void): Hands => ({
    selected: openedWait(sheet, waits),
    shown: top ? `${top.kind}:${top.id}` : null,
    onWait: ({ need }) => {
      const session = need.kind === "question" && payload.open.find((u) => u.kind === "session" && u.id === need.ref.session_id);
      if (session) go({ kind: "unit", id: session.id });
      else openNeed(need);
    },
    onProject: (id) => go({ kind: "project", id }),
    onPart: (slug, part) => go({ kind: "part", id: `${slug}/${part}` }),
    onUnit: (unit) => go({ kind: "unit", id: unit.id }),
  });
  const hands = handsFor(nav.open);
  const openStopped = () => {
    if (stopped > 1) nav.open({ kind: "waits", id: "stopped" });
    else if (blocking.length) hands.onWait(blocking[0]);
    else nav.open({ kind: "unit", id: asking[0].id });
  };
  const openStuck = () => (stuck.length > 1 ? nav.open({ kind: "waits", id: "merge" }) : hands.onWait(stuck[0]));
  const first = blocking[0]?.name ?? asking[0]?.asks ?? asking[0]?.title;

  return (
    <LiveNavContext.Provider value={inPlace}>
      <div className="@container h-full min-h-0 overflow-y-auto bg-bg">
        <div
          className={cn(
            "flex flex-col gap-4 px-4 pt-3 desk:px-7 desk:pt-3.5 desk:pb-6",
            "phone:gap-3 phone:pb-[calc(1.5rem+env(safe-area-inset-bottom)+var(--view-strip-space,0px)+var(--capture-space,0px))]"
          )}
        >
          <header className="flex flex-wrap items-center gap-x-3 gap-y-2">
            <div className="flex min-w-0 items-baseline gap-x-2.5 phone:flex-1 phone:flex-col">
              <h2 className="text-heading font-semibold tracking-tight">{waitingWords(waitCount(waits, payload.open, clock), whole)}</h2>
              <p className="text-body text-ink-2">{runWords(working, unheard, listed)}</p>
            </div>
            <span className="ml-auto desk:order-last">
              <LiveStatus payload={read} silent={silent} nowMs={nowMs} failed={failed} partial={lacksMap(read)} retry={retry} />
            </span>
            {(stopped > 0 || pills.length > 0) && (
              <div className="flex min-w-0 flex-wrap gap-2 phone:w-full">
                {stopped > 0 && (
                  <Button variant="outline" onClick={openStopped} className={cn(PILL_CLASS, WARN_CLASS)}>
                    <span className="truncate">Answer first: {first}</span>
                  </Button>
                )}
                {pills.map(({ id, label }) => (
                  <Button key={id} variant="outline" onClick={() => nav.open({ kind: "waits", id })} className={PILL_CLASS}>
                    {label}
                  </Button>
                ))}
              </div>
            )}
            {stuck.length > 0 && (
              <div className="order-last -my-1 w-full">
                <Button variant="ghost" onClick={openStuck} className="-ml-2 h-11 gap-1 px-2 text-err hover:text-err desk:h-8">
                  {stuck.length} did not go live
                  <ChevronRight aria-hidden="true" />
                </Button>
              </div>
            )}
          </header>

          {missing && (
            <p className="text-meta text-warn">
              Couldn&apos;t load {missing}.{stale && ` This is how it stood ${span(secondsBetween(payload.now, nowMs))} ago.`}
            </p>
          )}
          {silent.map((c) => (
            <p key={c.name} className="text-meta text-warn">
              No word from the {c.name} for {span(secondsBetween(c.heard_at, nowMs))}. It may be asleep or off. This is what it last said.
            </p>
          ))}

          {frames.length > 0 && <Columns frames={frames} hands={hands} clock={clock} />}

          {whole && listed && frames.length === 0 && (
            <EmptyState title="All quiet">A session shows here once it starts, and so does a plan or a change that waits for you.</EmptyState>
          )}
          {whole && quiet.length > 0 && (
            <p className="px-0.5 text-meta text-ink-2">
              <span className="text-muted-foreground">Nothing going on in </span>
              {quiet.join(" · ")}
            </p>
          )}

          <div className="grid items-start gap-3 desk:grid-cols-2 desk:gap-4">
            {payload.recent.length > 0 && (
              <Fold title="Finished lately" summary={payload.recent.length} defaultOpen={waits.length === 0 && !isMobile}>
                <div className="-mx-3 -my-2 divide-y divide-line md:-mx-4">
                  <Recent rows={payload.recent} nowMs={nowMs} bare />
                </div>
              </Fold>
            )}
            {idle.length > 0 && (
              <Fold title="Idle sessions" summary={idle.length}>
                <div className="-mx-3 -my-2 divide-y divide-line md:-mx-4">
                  {idle.map((unit) => (
                    <Row
                      key={unit.id}
                      unit={unit}
                      asOfMs={clock.asOfMs}
                      nowMs={nowMs}
                      lost={isLost(unit)}
                      onToggle={() => hands.onUnit(unit)}
                      kept={kept}
                    />
                  ))}
                </div>
              </Fold>
            )}
          </div>
        </div>
        <NowPanel
          nav={nav}
          frames={frames}
          units={payload.open}
          projects={payload.projects}
          pills={pills}
          hands={handsFor(nav.push)}
          clock={clock}
          whole={whole}
        />
        <DetailOnTopContext.Provider value>
          <CardSheet view="work:now" cards={null} onChanged={retry} />
        </DetailOnTopContext.Provider>
      </div>
    </LiveNavContext.Provider>
  );
}
