import { useMemo, useState } from "react";

import { DetailSlotContext } from "@/components/shell/detailSlot";
import { CardFixture } from "@/dev/cardFixture";
import { StopDetail } from "@/features/plans/map/StopDetail";
import { viewMap } from "@/features/plans/map/model";
import { useIsMobile } from "@/hooks/useIsMobile";
import { PlanMapWidget } from "@/widgets/PlanMapWidget";

import type { MockPlan } from "./model";

export function PlanMapCardPage({ plan }: { plan: MockPlan }) {
  const isMobile = useIsMobile();
  const [selected, setSelected] = useState<string | null>(null);
  const [row, setRow] = useState<HTMLDivElement | null>(null);
  const map = useMemo(() => viewMap(plan.map!), [plan.map]);
  const card = <PlanMapWidget slug={plan.slug} title={plan.title} version={plan.version} map={plan.map!} />;
  return (
    <DetailSlotContext.Provider value={row}>
      <div ref={setRow} className="flex h-full min-h-0">
        <main className="min-w-0 flex-1 overflow-y-auto">
          <div className="flex flex-col gap-6 p-4">
            <section className="flex flex-col gap-2">
              <h2 className="text-meta text-muted-foreground">In Sazed chat, console theme: tap a square for the stop</h2>
              <div className="flex w-full max-w-[720px] flex-col gap-3">
                <p className="text-body text-ink">Here's where the plan stands: {plan.title}.</p>
                <PlanMapWidget slug={plan.slug} title={plan.title} version={plan.version} map={plan.map!} onOpenStop={setSelected} />
              </div>
            </section>
            {!isMobile && (
              <section className="flex flex-col gap-2">
                <h2 className="text-meta text-muted-foreground">In an MCP Apps host at 320, 400 and 700: no stop detail</h2>
                <CardFixture>{card}</CardFixture>
              </section>
            )}
          </div>
        </main>
        <StopDetail
          map={map}
          stopId={selected}
          sectionTitle={(id) => plan.sections[id]?.title}
          onOpenSection={() => setSelected(null)}
          onOpen={setSelected}
          onClose={() => setSelected(null)}
        />
      </div>
    </DetailSlotContext.Provider>
  );
}
