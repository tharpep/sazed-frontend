import { forwardPlan } from "./planMap/forward";
import type { MockPlan } from "./planMap/model";
import { PlanMapPage } from "./planMap/PlanMapPage";

const plan: MockPlan = { ...forwardPlan, slug: "p32-new-plan", title: "A plan with no map yet", state: "draft", version: 1, updated: "saved 5m ago", map: null };

export default function Mock() {
  return <PlanMapPage plan={plan} />;
}
