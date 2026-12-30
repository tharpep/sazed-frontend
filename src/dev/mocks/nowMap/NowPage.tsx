import { useMemo, useRef, useState } from "react";

import { DetailOnTopContext } from "@/components/shell/detailSlot";
import { EmptyState, Fold } from "@/components/system";
import { Button } from "@/components/ui/button";
import { CardSheet } from "@/features/backlog/CardSheet";
import { plural, secondsBetween, span } from "@/features/live/format";
import { LiveNavContext, type LiveNav } from "@/features/live/liveNav";
import { LIST_SOURCES, LiveStatus, newestByName, SILENT_AFTER_S, SOURCE_WORDS, Unreachable } from "@/features/live/LivePanel";
import { Recent } from "@/features/live/Recent";
import { Row, type KeptSteps } from "@/features/live/RunningNow";
import { useLive } from "@/features/live/useLive";
import { useIsMobile } from "@/hooks/useIsMobile";
import { cn } from "@/lib/utils";
import { useNavStore, type ItemRef } from "@/store/navStore";

import { Frame, SmallFrame, type Clock, type Hands } from "./Frame";
import { NowPanel, useTrail, type Target } from "./NowPanel";
import { framesOf, isIdle, quietProjects, type NowPayload, type NowUnit, type ProjectFrame, type Wait } from "./place";
import { useColumns, usePlaces } from "./usePlaces";

const DRAWN_WAITS = 5;
const SMALL_SHOWN = 7;
const PILL_CLASS = "h-11 rounded-full px-3 text-meta font-normal desk:h-9";
const WARN_CLASS = "max-w-full shrink border-warn/45 bg-warn/10 font-medium text-warn hover:bg-warn/15 hover:text-warn";

const openSheet = (ref: ItemRef) => useNavStore.getState().openSheet(ref);

const inPlace: LiveNav = {
  openItem: (ref) => (ref.kind === "job" ? openSheet(ref) : useNavStore.getState().openItem(ref)),
  go: (hub, view) => useNavStore.getState().go(hub, view),
};

function cardRef(wait: Wait): ItemRef | null {
  const id = wait.need.ref.card_id;
  if (!id) return null;
  return id.startsWith("job:") ? { kind: "job", id: id.slice("job:".length) } : { kind: "backlog", id: id.replace(/^item:/, "") };
}

function openWait(wait: Wait) {
  const card = cardRef(wait);
  const { id } = wait.need.ref;
  if (card) openSheet(card);
  else if (wait.need.kind === "dispatch" && id) inPlace.openItem({ kind: "dispatch", id });
  else if (wait.need.kind === "held") inPlace.go("home", "home");
  else inPlace.go("chat", "conversation");
}

function waitWords(waits: number, known: boolean): string {
  if (waits) return `${waits} ${waits === 1 ? "waits" : "wait"} for you`;
  return known ? "Nothing waits for you" : "Can't tell what waits";
}

function runWords(working: number, unheard: number, known: boolean): string {
  if (working) return `${working} working${unheard ? `, ${unheard} not heard from` : ""}`;
  if (unheard) return `${unheard} not heard from`;
  return known ? "Nothing is running" : "";
}

function PhoneFrames({ frames, hands, clock }: { frames: ProjectFrame[]; hands: Hands; clock: Clock }) {
  const [drawn] = useState(() => {
    const waits = frames.reduce((sum, f) => sum + f.waits.length, 0);
    return new Set(waits <= DRAWN_WAITS ? frames.map((f) => f.slug) : []);
  });
  const [all, setAll] = useState(false);
  const shown = all || frames.length <= SMALL_SHOWN + 1 ? frames : frames.slice(0, SMALL_SHOWN);
  const rest = frames.slice(shown.length);
  const waiting = rest.reduce((sum, f) => sum + f.waits.length, 0);
  const working = rest.reduce((sum, f) => sum + f.units.length, 0);
  return (
    <div className="flex flex-col gap-2.5">
      {shown.map((f) =>
        drawn.has(f.slug) ? <Frame key={f.slug} frame={f} hands={hands} clock={clock} /> : <SmallFrame key={f.slug} frame={f} hands={hands} clock={clock} />
      )}
      {rest.length > 0 && (
        <Button variant="outline" onClick={() => setAll(true)} className="h-11 text-meta font-normal">
          {rest.length} more: {[waiting && `${waiting} waiting`, working && `${working} running`].filter(Boolean).join(", ")}
        </Button>
      )}
    </div>
  );
}

function Columns({ frames, hands, clock }: { frames: ProjectFrame[]; hands: Hands; clock: Clock }) {
  const box = useRef<HTMLDivElement>(null);
  const columns = usePlaces(frames, useColumns(box));
  return (
    <div ref={box} className="flex items-start gap-4">
      {columns.map((column, i) => (
        <div key={i} className="flex min-w-0 flex-1 flex-col gap-4">
          {column.map((f) => (
            <Frame key={f.slug} frame={f} hands={hands} clock={clock} />
          ))}
        </div>
      ))}
    </div>
  );
}

function pressed(target: Target | undefined, sheet: ItemRef | undefined, frames: ProjectFrame[]): string | null {
  const wait = sheet && frames.flatMap((f) => f.waits).find((w) => cardRef(w)?.id === sheet.id);
  if (wait) return wait.key;
  return target ? `${target.kind}:${target.id}` : null;
}

export function NowPage() {
  const { payload: seen, nowMs, failed, retry } = useLive();
  const payload = seen as NowPayload | null;
  const isMobile = useIsMobile();
  const nav = useTrail();
  const sheet = useNavStore((s) => s.sheet["work:now"]);
  const [kept] = useState<KeptSteps>(() => new Map());
  const frames = useMemo(() => (payload ? framesOf(payload) : []), [payload]);

  if (!payload)
    return failed ? <Unreachable retry={retry} /> : <p className="px-4 py-4 text-meta text-muted-foreground desk:px-7">Loading…</p>;

  const computers = newestByName(payload.computers);
  const silent = computers.filter((c) => secondsBetween(c.heard_at, Date.parse(payload.now)) > SILENT_AFTER_S);
  const isLost = (unit: NowUnit) => silent.some((c) => c.name === unit.computer);
  const clock: Clock = { asOfMs: Date.parse(payload.now), nowMs, isLost, kept };
  const known = !payload.degraded.some((name) => LIST_SOURCES.includes(name));

  const waits = frames.flatMap((f) => f.waits);
  const heard = payload.open.filter((u) => !isLost(u));
  const asking = heard.filter((u) => u.state === "needs_you");
  const working = heard.filter((u) => u.state === "working").length;
  const unheard = payload.open.filter((u) => isLost(u) && !isIdle(u)).length;
  const idle = payload.open.filter(isIdle);
  const answers = waits.filter((w) => w.kind === "answer");
  const stopped = answers.length + asking.length;
  const count = (kind: Wait["kind"]) => waits.filter((w) => w.kind === kind).length;
  const quiet = quietProjects(payload, frames);
  const missing = payload.degraded.map((name) => SOURCE_WORDS[name] ?? name).join(", ");

  const top = nav.trail[nav.trail.length - 1];
  const go = top ? nav.push : nav.open;
  const hands: Hands = {
    selected: pressed(nav.trail[0], sheet, frames),
    onWait: openWait,
    onProject: (id) => go({ kind: "project", id }),
    onPart: (slug, part) => go({ kind: "part", id: `${slug}/${part}` }),
    onUnit: (unit) => go({ kind: "unit", id: unit.id }),
  };
  const openStopped = () => {
    if (stopped > 1) nav.open({ kind: "waits", id: "answer" });
    else if (answers.length) openWait(answers[0]);
    else nav.open({ kind: "unit", id: asking[0].id });
  };
  const first = answers[0]?.text ?? asking[0]?.asks ?? asking[0]?.title;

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
              <h2 className="text-heading font-semibold tracking-tight">{waitWords(waits.length + asking.length, known)}</h2>
              <p className="text-body text-ink-2">{runWords(working, unheard, known)}</p>
            </div>
            <span className="ml-auto desk:order-last">
              <LiveStatus payload={payload} silent={silent} nowMs={nowMs} failed={failed} retry={retry} />
            </span>
            {stopped + count("merge") + count("plan") > 0 && (
              <div className="flex min-w-0 flex-wrap gap-2 phone:w-full">
                {stopped > 0 && (
                  <Button variant="outline" onClick={openStopped} className={cn(PILL_CLASS, WARN_CLASS)}>
                    <span className="truncate">{stopped > 1 ? `${stopped} stopped until you answer` : `Answer first: ${first}`}</span>
                  </Button>
                )}
                {count("merge") > 0 && (
                  <Button variant="outline" onClick={() => nav.open({ kind: "waits", id: "merge" })} className={PILL_CLASS}>
                    {count("merge")} ready to merge
                  </Button>
                )}
                {count("plan") > 0 && (
                  <Button variant="outline" onClick={() => nav.open({ kind: "waits", id: "plan" })} className={PILL_CLASS}>
                    {plural(count("plan"), "plan", "plans")} to approve
                  </Button>
                )}
              </div>
            )}
          </header>

          {missing && <p className="text-meta text-warn">Couldn&apos;t load {missing}.</p>}
          {silent.map((c) => (
            <p key={c.name} className="text-meta text-warn">
              No word from the {c.name} for {span(secondsBetween(c.heard_at, nowMs))}. It may be asleep or off. This is what it last said.
            </p>
          ))}

          {frames.length > 0 &&
            (isMobile ? <PhoneFrames frames={frames} hands={hands} clock={clock} /> : <Columns frames={frames} hands={hands} clock={clock} />)}

          {known && frames.length === 0 && (
            <EmptyState title="All quiet">A session shows here once it starts, and so does a plan or a change that waits for you.</EmptyState>
          )}
          {known && quiet.length > 0 && (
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
                      open={false}
                      onToggle={() => hands.onUnit(unit)}
                      kept={kept}
                    />
                  ))}
                </div>
              </Fold>
            )}
          </div>
        </div>
        <NowPanel nav={nav} frames={frames} units={payload.open} hands={hands} clock={clock} />
        <DetailOnTopContext.Provider value>
          <CardSheet view="work:now" cards={null} onChanged={retry} />
        </DetailOnTopContext.Provider>
      </div>
    </LiveNavContext.Provider>
  );
}
