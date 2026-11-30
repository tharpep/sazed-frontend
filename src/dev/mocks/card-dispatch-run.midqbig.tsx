import { WidgetFixture } from "../cardFixture";
import { dispatchMidQuestionBig } from "@/mock/dispatchSamples";

export default function Mock() {
  return <WidgetFixture name="DispatchRunWidget" props={dispatchMidQuestionBig} />;
}
