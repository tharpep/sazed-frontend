import { AutomationsPage } from "@/features/automations/AutomationsPage";

import { MockApi } from "./automations/MockApi";

export default function Mock() {
  return <MockApi page={AutomationsPage} />;
}
