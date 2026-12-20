import { forwardPlan } from "./planMap/forward";
import { PlanMapCard } from "./planMap/PlanMapCard";

export default function Mock() {
  return <PlanMapCard plan={forwardPlan} />;
}
