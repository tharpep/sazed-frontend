import type { ReactNode } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";

import { DetailPanel } from "@/components/shell/DetailPanel";
import { Facts, Fold, ListRow, ListSection, Note, StatusPill, type Tone } from "@/components/system";
import { Button } from "@/components/ui/button";
import { PlanMarkdown, STAGE_DOT } from "@/features/plans/planParts";
import { cn } from "@/lib/utils";

import { progressText, STATUS_WORD, waitingStops, type MapCard, type MapStop, type MockPlan, type StopStatus } from "./model";
import { ProgressLine, StationMarker } from "./Station";

const TONE: Record<StopStatus, Tone> = {
  done: "ok",
  in_flight: "accent",
  needs_me: "warn",
  blocked: "err",
  next: "neutral",
  planned: "neutral",
  dropped: "neutral",
};

const STAGE_WORD: Record<MapCard["stage"], string> = {
  inbox: "Inbox",
  next: "Next",
  doing: "In flight",
  needs_me: "Needs you",
  done: "Done",
  dismissed: "Dismissed",
  stale: "Stale",
  parked: "Parked",
};

const isDropped = (c: MapCard) => c.stage === "dismissed" || c.stage === "stale";

function CardList({ cards }: { cards: MapCard[] }) {
  return (
    <ListSection title={`Cards · ${cards.length}`}>
      {cards.map((c) => (
        <ListRow
          key={c.id}
          wrap
          leading={
            <span
              aria-hidden="true"
              className={cn("block size-1.5 rounded-full", c.stage in STAGE_DOT ? STAGE_DOT[c.stage as keyof typeof STAGE_DOT] : "bg-line")}
            />
          }
          title={<span className={cn(isDropped(c) && "text-muted-foreground line-through")}>{c.title}</span>}
          description={STAGE_WORD[c.stage]}
          meta={<span className="font-mono">{c.id.replace(/^item:/, "").slice(0, 8)}</span>}
        />
      ))}
    </ListSection>
  );
}

function Edges({ title, rows, onOpen }: { title: string; rows: { stop: MapStop; label?: string; lane: string }[]; onOpen: (id: string) => void }) {
  if (!rows.length) return null;
  return (
    <ListSection title={title}>
      {rows.map(({ stop, label, lane }) => (
        <ListRow
          key={stop.id}
          wrap
          leading={<StationMarker stop={stop} number={0} className="size-4 [&_svg]:size-2.5" />}
          title={stop.title}
          description={[lane, label].filter(Boolean).join(" · ")}
          meta={STATUS_WORD[stop.resolved.status]}
          onClick={() => onOpen(stop.id)}
        />
      ))}
    </ListSection>
  );
}

function WaitingStepper({ waiting, at, onOpen }: { waiting: MapStop[]; at: number; onOpen: (id: string) => void }) {
  const prev = waiting[at - 1];
  const next = waiting[at + 1];
  return (
    <div className="flex w-full items-center gap-2">
      <Button variant="outline" disabled={!prev} onClick={() => prev && onOpen(prev.id)} aria-label="Previous stop that needs you">
        <ChevronLeft data-icon="inline-start" aria-hidden="true" />
        Previous
      </Button>
      <span className="flex-1 text-center text-meta text-ink-2 tabular-nums">
        Needs you · {at + 1} of {waiting.length}
      </span>
      <Button variant="outline" disabled={!next} onClick={() => next && onOpen(next.id)} aria-label="Next stop that needs you">
        Next
        <ChevronRight data-icon="inline-end" aria-hidden="true" />
      </Button>
    </div>
  );
}

export function StopDetail({ plan, stopId, onOpen, onClose }: { plan: MockPlan; stopId: string | null; onOpen: (id: string) => void; onClose: () => void }) {
  const map = plan.map;
  const stop = map?.stops.find((s) => s.id === stopId) ?? null;
  const laneName = (id: string) => map?.lanes.find((l) => l.id === id)?.name ?? id;
  const byId = (id: string) => map?.stops.find((s) => s.id === id);
  const inLane = stop ? (map?.stops.filter((s) => s.lane === stop.lane) ?? []) : [];

  const leadsTo = stop
    ? (map?.edges ?? []).filter((e) => e.from === stop.id).flatMap((e) => {
        const to = byId(e.to);
        return to ? [{ stop: to, label: e.label, lane: laneName(to.lane) }] : [];
      })
    : [];
  const fedBy = stop
    ? (map?.edges ?? []).filter((e) => e.to === stop.id).flatMap((e) => {
        const from = byId(e.from);
        return from ? [{ stop: from, label: e.label, lane: laneName(from.lane) }] : [];
      })
    : [];
  const waiting = map ? waitingStops(map) : [];
  const at = stop ? waiting.indexOf(stop) : -1;
  const sections = (stop?.links ?? []).filter((l) => l.startsWith("section:") && !stop?.view.broken.includes(l));

  return (
    <DetailPanel
      open={stop !== null}
      onClose={onClose}
      title={stop?.title ?? ""}
      description={stop ? `${laneName(stop.lane)} · stop ${inLane.indexOf(stop) + 1} of ${inLane.length}` : undefined}
      footer={at >= 0 && <WaitingStepper waiting={waiting} at={at} onOpen={onOpen} />}
    >
      {stop && (
        <div className="flex flex-col gap-4">
          <div className="flex flex-col gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <StatusPill tone={TONE[stop.resolved.status]}>{STATUS_WORD[stop.resolved.status]}</StatusPill>
              {stop.view.current && <span className="text-caption text-ink">Now in this lane</span>}
            </div>
            <ProgressLine stop={stop} />
            {stop.sub && <p className="text-meta text-ink-2 [overflow-wrap:anywhere]">{stop.sub}</p>}
          </div>

          {stop.view.broken.map((l) => (
            <Note key={l} tone="err" lead="Broken link.">
              <span className="font-mono">{l}</span> points at nothing, so the status leaves it out.
            </Note>
          ))}

          <Facts
            rows={[
              ["Status from", stop.resolved.by_hand ? (stop.links?.length ? "Set by hand until a card lands on its sections" : "Set by hand: no card or section linked") : "The board"],
              ...(progressText(stop) ? ([["Progress", progressText(stop)]] as [string, string][]) : []),
              ...(stop.links?.length
                ? ([
                    [
                      "Links",
                      <span key="l" className="flex flex-col font-mono text-caption [overflow-wrap:anywhere]">
                        {stop.links.map((l) => (
                          <span key={l} className={cn(stop.view.broken.includes(l) && "text-err line-through")}>
                            {l}
                          </span>
                        ))}
                      </span>,
                    ],
                  ] as [string, ReactNode][])
                : []),
            ]}
          />

          {stop.note && <p className="text-body text-ink-2 [overflow-wrap:anywhere]">{stop.note}</p>}

          {stop.resolved.cards.length > 0 && <CardList cards={stop.resolved.cards} />}

          {sections.map((l) => {
            const id = l.slice("section:".length);
            const section = plan.sections[id];
            if (!section) return null;
            return (
              <Fold key={l} title={section.title} summary={`#${id}`} defaultOpen>
                <PlanMarkdown>{section.text}</PlanMarkdown>
              </Fold>
            );
          })}

          <Edges title="Leads to" rows={leadsTo} onOpen={onOpen} />
          <Edges title="Fed by" rows={fedBy} onOpen={onOpen} />
        </div>
      )}
    </DetailPanel>
  );
}
