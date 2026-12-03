import { WidgetFixture } from "../cardFixture";
import { jobRunning } from "@/mock/infoJobSamples";

export default function Mock() {
  return <WidgetFixture name="JobWidget" props={jobRunning} />;
}
