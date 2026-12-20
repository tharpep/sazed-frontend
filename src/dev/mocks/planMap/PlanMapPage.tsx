import { useState } from "react";

import { DetailSlotContext } from "@/components/shell/detailSlot";
import { EmptyState, Page, PageBody } from "@/components/system";
import { PlanMap } from "@/features/plans/map/PlanMap";
import { PlanMarkdown, PlanStatePill } from "@/features/plans/planParts";

import type { MockPlan } from "./model";

export function PlanMapPage({ plan }: { plan: MockPlan }) {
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
                <p className="font-mono text-caption text-muted-foreground">
                  {plan.slug} · v{plan.version} · {plan.updated}
                </p>
              </header>
              {plan.map ? (
                <PlanMap
                  map={plan.map}
                  sectionTitle={(id) => plan.sections[id]?.title}
                  onOpenSection={(id) => document.getElementById(`section-${id}`)?.scrollIntoView({ block: "start" })}
                />
              ) : (
                <EmptyState title="No map yet">
                  A map shows this plan's lanes and stops, each with its status from the board. An agent adds one with
                  plan_map_patch; until then the sections below are the plan.
                </EmptyState>
              )}
              {firstSections.length > 0 && (
                <section aria-label="Sections" className="flex flex-col gap-4 border-t border-line pt-5">
                  {firstSections.map(([id, { title, text }]) => (
                    <div key={id} id={`section-${id}`} className="flex flex-col gap-1.5">
                      <h2 className="flex items-baseline gap-2 text-title font-semibold text-ink">
                        {title}
                        <span className="font-mono text-caption font-normal text-muted-foreground">#{id}</span>
                      </h2>
                      <PlanMarkdown>{text}</PlanMarkdown>
                    </div>
                  ))}
                </section>
              )}
            </PageBody>
          </Page>
        </main>
      </div>
    </DetailSlotContext.Provider>
  );
}
