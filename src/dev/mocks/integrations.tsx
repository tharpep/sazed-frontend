import { IntegrationsPage } from "@/features/gateway/IntegrationsPage";

import { MockApi } from "./integrations/MockApi";

export default function Mock() {
  return <MockApi page={IntegrationsPage} />;
}
