import type { ReactNode } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";

import type { MapCard } from "@/api/plans";
import { DetailPanel } from "@/components/shell/DetailPanel";
import { Facts, ListRow, ListSection, Note, StatusPill, type Tone } from "@/components/system";
import { Button } from "@/components/ui/button";
import { STAGE_DOT } from "@/features/plans/planParts";
import { cn } from "@/lib/utils";

import { progressText, STATUS_WORD, stopOrder, stopsIn, type StopStatus, type ViewMap, type ViewStop } from "./model";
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

interface EdgeRow {
  stop: ViewStop;
  label?: string;
  lane: string;
}

function Edges({ title, rows, onOpen }: { title: string; rows: EdgeRow[]; onOpen: (id: string) => void }) {
  if (!rows.length) return null;
  return (
    <ListSection title={title}>
      {rows.map(({ stop, label, lane }) => (
        <ListRow
          key={stop.id}
          wrap
          leading={<StationMarker stop={stop} className="size-4 [&_svg]:size-2.5" />}
          title={stop.title}
          description={[lane, label].filter(Boolean).join(" · ")}
          meta={STATUS_WORD[stop.resolved.status]}
          onClick={() => onOpen(stop.id)}
        />
      ))}
    </ListSection>
  );
}

function StopStepper({ order, at, onOpen }: { order: ViewStop[]; at: number; onOpen: (id: string) => void }) {
  const prev = order[at - 1];
  const next = order[at + 1];
  return (
    <div className="flex w-full items-center gap-2">
      <Button variant="outline" disabled={!prev} className="min-h-11 desk:min-h-0" onClick={() => prev && onOpen(prev.id)} aria-label="Previous stop">
        <ChevronLeft data-icon="inline-start" aria-hidden="true" />
        Previous
      </Button>
      <span aria-live="polite" className="flex-1 text-center text-meta text-ink-2 tabular-nums">
        Stop {at + 1} of {order.length}
        <span className="sr-only">: {order[at].title}</span>
      </span>
      <Button variant="outline" disabled={!next} className="min-h-11 desk:min-h-0" onClick={() => next && onOpen(next.id)} aria-label="Next stop">
        Next
        <ChevronRight data-icon="inline-end" aria-hidden="true" />
      </Button>
    </div>
  );
}

interface StopDetailProps {
  map: ViewMap;
  stopId: string | null;
  sectionTitle: (id: string) => string | undefined;
  onOpenSection: (id: string) => void;
  onOpen: (id: string) => void;
  onClose: () => void;
  finalFocus: () => HTMLElement | null;
}

export function StopDetail({ map, stopId, sectionTitle, onOpenSection, onOpen, onClose, finalFocus }: StopDetailProps) {
  const stop = map.stops.find((s) => s.id === stopId) ?? null;
  const laneName = (id: string) => map.lanes.find((l) => l.id === id)?.name ?? id;
  const byId = (id: string) => map.stops.find((s) => s.id === id);
  const inLane = stop ? stopsIn(map, stop.lane) : [];
  const order = stopOrder(map);

  const edgeRows = (end: "from" | "to"): EdgeRow[] => {
    if (!stop) return [];
    const other = end === "from" ? "to" : "from";
    return map.edges
      .filter((e) => e[end] === stop.id)
      .flatMap((e) => {
        const linked = byId(e[other]);
        return linked ? [{ stop: linked, label: e.label, lane: laneName(linked.lane) }] : [];
      });
  };

  const sections = (stop?.links ?? []).filter((l) => l.startsWith("section:") && !stop?.view.broken.includes(l)).map((l) => l.slice("section:".length));

  return (
    <DetailPanel
      open={stop !== null}
      onClose={onClose}
      itemKey={stop?.id}
      finalFocus={finalFocus}
      title={stop?.title ?? ""}
      description={stop ? `${laneName(stop.lane)} · stop ${inLane.indexOf(stop) + 1} of ${inLane.length}` : undefined}
      footer={stop && <StopStepper order={order} at={order.indexOf(stop)} onOpen={onOpen} />}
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

          {sections.length > 0 && (
            <ListSection title="Plan sections">
              {sections.map((id) => (
                <ListRow
                  key={id}
                  wrap
                  flush
                  title={sectionTitle(id) ?? `#${id}`}
                  description="Go to this section"
                  meta={<span className="font-mono">#{id}</span>}
                  onClick={() => onOpenSection(id)}
                />
              ))}
            </ListSection>
          )}

          <Edges title="Leads to" rows={edgeRows("from")} onOpen={onOpen} />
          <Edges title="Fed by" rows={edgeRows("to")} onOpen={onOpen} />
        </div>
      )}
    </DetailPanel>
  );
}
