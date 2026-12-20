import { forwardPlan } from "./planMap/forward";
import { PlanMapCardPage } from "./planMap/PlanMapCardPage";

export default function Mock() {
  return <PlanMapCardPage plan={forwardPlan} />;
}
