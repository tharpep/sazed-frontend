import { WidgetFixture } from "../cardFixture";
import { dispatchUnknown } from "@/mock/dispatchSamples";

export default function Mock() {
  return <WidgetFixture name="DispatchRunWidget" props={dispatchUnknown} />;
}
