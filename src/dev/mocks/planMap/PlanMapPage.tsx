import { useState } from "react";

import { DetailSlotContext } from "@/components/shell/detailSlot";
import { Chip, EmptyState, Fold, Note, Page, PageBody } from "@/components/system";
import { PlanMarkdown, PlanStatePill } from "@/features/plans/planParts";
import { useIsMobile } from "@/hooks/useIsMobile";

import { countsLine, laneSummary, needYou, waitingStops, type MockPlan } from "./model";
import { MapKey, StationColumn, StationRow } from "./Station";
import { StopDetail } from "./StopDetail";

function LaneSummary({ done, needs, now }: { done: string; needs: string | null; now: string | null }) {
  return (
    <span className="font-sans">
      {done}
      {needs && <span className="text-warn"> · {needs}</span>}
      {now && <span className="text-ink-2"> · now: {now}</span>}
    </span>
  );
}

function MapBody({ plan, selected, onOpen }: { plan: MockPlan; selected: string | null; onOpen: (id: string) => void }) {
  const isMobile = useIsMobile();
  const map = plan.map!;
  const waiting = waitingStops(map);
  const firstNeeds = waiting[0];
  const asks = map.stops.filter((s) => s.ask);
  const broken = map.problems[0];

  return (
    <section aria-label="Map" className="flex flex-col gap-3">
      <p className="text-meta text-ink-2">{countsLine(map.stops)}</p>
      {(firstNeeds || asks.length > 0 || broken) && (
        <div className="flex flex-wrap gap-2">
          {firstNeeds && (
            <Chip tone="warn" onClick={() => onOpen(firstNeeds.id)}>
              {needYou(waiting.length)}
            </Chip>
          )}
          {asks.length > 0 && (
            <Chip onClick={() => onOpen(asks[0].id)}>
              {asks.length} open {asks.length === 1 ? "question" : "questions"}
            </Chip>
          )}
          {broken && <Chip onClick={() => onOpen(broken.stop)}>{map.problems.length} {map.problems.length === 1 ? "link" : "links"} to fix</Chip>}
        </div>
      )}
      {map.problems.length > 0 && (
        <Note tone="warn" lead={`${map.problems.length} ${map.problems.length === 1 ? "link points" : "links point"} at nothing.`}>
          {map.problems.map((p) => (
            <span key={p.stop + p.link} className="[overflow-wrap:anywhere]">
              {map.stops.find((s) => s.id === p.stop)?.title}: <span className="font-mono">{p.link}</span>.{" "}
            </span>
          ))}
          The stops' statuses leave them out until the plan is fixed.
        </Note>
      )}
      <div className="flex flex-col gap-2">
        {map.lanes.map((lane) => {
          const stops = map.stops.filter((s) => s.lane === lane.id);
          const summary = laneSummary(stops);
          const open = !isMobile || stops.some((s) => s.resolved.status === "needs_me");
          return (
            <Fold
              key={`${lane.id}-${isMobile}`}
              title={lane.name}
              summary={stops.length ? <LaneSummary {...summary} /> : "no stops yet"}
              defaultOpen={open}
            >
              {lane.sub && <p className="px-0.5 pb-1 text-caption text-muted">{lane.sub}</p>}
              {stops.length === 0 ? (
                <p className="py-2 text-meta text-muted">This lane has no stops yet.</p>
              ) : isMobile ? (
                <StationColumn stops={stops} selected={selected} onOpen={onOpen} />
              ) : (
                <StationRow stops={stops} selected={selected} onOpen={onOpen} />
              )}
            </Fold>
          );
        })}
      </div>
      <MapKey />
    </section>
  );
}

export function PlanMapPage({ plan }: { plan: MockPlan }) {
  const [selected, setSelected] = useState<string | null>(null);
  const [row, setRow] = useState<HTMLDivElement | null>(null);
  const firstSections = Object.entries(plan.sections).slice(0, 2);

  return (
    <DetailSlotContext.Provider value={row}>
      <div ref={setRow} className="flex h-full min-h-0">
        <main className="flex min-w-0 flex-1 flex-col">
          <Page>
            <PageBody>
              <header className="flex flex-col gap-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="text-title font-semibold text-ink">{plan.title}</h1>
                  <PlanStatePill state={plan.state} />
                </div>
                <p className="font-mono text-caption text-muted">
                  {plan.slug} · v{plan.version} · {plan.updated}
                </p>
              </header>
              {plan.map ? (
                <MapBody plan={plan} selected={selected} onOpen={setSelected} />
              ) : (
                <EmptyState title="No map yet">
                  A map shows this plan's lanes and stops, each with its status from the board. An agent adds one with
                  plan_map_patch; until then the sections below are the plan.
                </EmptyState>
              )}
              {firstSections.length > 0 && (
                <section aria-label="Sections" className="flex flex-col gap-4 border-t border-line pt-5">
                  {firstSections.map(([id, { title, text }]) => (
                    <div key={id} className="flex flex-col gap-1.5">
                      <h2 className="flex items-baseline gap-2 text-title font-semibold text-ink">
                        {title}
                        <span className="font-mono text-caption font-normal text-muted">#{id}</span>
                      </h2>
                      <PlanMarkdown>{text}</PlanMarkdown>
                    </div>
                  ))}
                </section>
              )}
            </PageBody>
          </Page>
        </main>
        <StopDetail plan={plan} stopId={selected} onOpen={setSelected} onClose={() => setSelected(null)} />
      </div>
    </DetailSlotContext.Provider>
  );
}
