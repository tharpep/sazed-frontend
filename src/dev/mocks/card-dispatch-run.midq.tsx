import { WidgetFixture } from "../cardFixture";
import { dispatchMidQuestion } from "@/mock/dispatchSamples";

export default function Mock() {
  return <WidgetFixture name="DispatchRunWidget" props={dispatchMidQuestion} />;
}
