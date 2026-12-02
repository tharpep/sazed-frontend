import { WidgetFixture } from "../cardFixture";
import { jobFailed } from "@/mock/infoJobSamples";

export default function Mock() {
  return <WidgetFixture name="JobWidget" props={jobFailed} />;
}
