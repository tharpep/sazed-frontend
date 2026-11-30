import { WidgetFixture } from "../cardFixture";
import { dispatchWorst } from "@/mock/dispatchSamples";

export default function Mock() {
  return <WidgetFixture name="DispatchRunWidget" props={dispatchWorst} />;
}
