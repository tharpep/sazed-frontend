import { worstPlan } from "./planMap/worst";
import { PlanMapPage } from "./planMap/PlanMapPage";

export default function Mock() {
  return <PlanMapPage plan={worstPlan} />;
}
