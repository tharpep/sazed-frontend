import { forwardPlan } from "./planMap/forward";
import { PlanMapPage } from "./planMap/PlanMapPage";

export default function Mock() {
  return <PlanMapPage plan={forwardPlan} />;
}
