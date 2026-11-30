import { WidgetFixture } from "../cardFixture";
import { dispatchLongWords } from "@/mock/dispatchSamples";

export default function Mock() {
  return <WidgetFixture name="DispatchRunWidget" props={dispatchLongWords} />;
}
