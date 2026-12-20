import { agentStackPlan } from "./planMap/agentStack";
import { PlanMapPage } from "./planMap/PlanMapPage";

export default function Mock() {
  return <PlanMapPage plan={agentStackPlan} />;
}
