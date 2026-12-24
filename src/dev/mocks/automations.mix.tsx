import { Trial } from "./automations/Trial";
import { AutomationsPage } from "./automations/mix/AutomationsPage";

export default function Mock() {
  return <Trial page={AutomationsPage} />;
}
