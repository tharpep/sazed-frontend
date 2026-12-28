import { CardFixture } from "@/dev/cardFixture";
import { useIsMobile } from "@/hooks/useIsMobile";
import { PlanMapWidget } from "@/widgets/PlanMapWidget";

import type { MockPlan } from "./model";

export function PlanMapCardPage({ plan }: { plan: MockPlan }) {
  const isMobile = useIsMobile();
  const card = <PlanMapWidget slug={plan.slug} title={plan.title} version={plan.version} map={plan.map} />;
  return (
    <main className="h-full min-w-0 overflow-y-auto">
      <div className="flex flex-col gap-6 p-4">
        <section className="flex flex-col gap-2">
          <h2 className="text-meta text-muted-foreground">In Sazed chat, console theme</h2>
          <div className="flex w-full max-w-[720px] flex-col gap-3">
            <p className="text-body text-ink">Here's where the plan stands: {plan.title}.</p>
            {card}
          </div>
        </section>
        {!isMobile && (
          <section className="flex flex-col gap-2">
            <h2 className="text-meta text-muted-foreground">In an MCP Apps host at 320, 400 and 700</h2>
            <CardFixture>{card}</CardFixture>
          </section>
        )}
      </div>
    </main>
  );
}
