import { WidgetFixture } from "../cardFixture";
import { jobWaiting } from "@/mock/infoJobSamples";

export default function Mock() {
  return <WidgetFixture name="JobWidget" props={jobWaiting} />;
}
