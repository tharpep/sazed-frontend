import { MockApi } from "./integrations/MockApi";
import { IntegrationsPage } from "./integrations/main/IntegrationsPage";

export default function Mock() {
  return <MockApi page={IntegrationsPage} />;
}
