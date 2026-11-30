import { WidgetFixture } from "../cardFixture";
import { dispatchHundred } from "@/mock/dispatchSamples";

export default function Mock() {
  return <WidgetFixture name="DispatchRunWidget" props={dispatchHundred} />;
}
