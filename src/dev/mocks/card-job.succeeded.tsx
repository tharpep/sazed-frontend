import { WidgetFixture } from "../cardFixture";
import { jobSucceeded } from "@/mock/infoJobSamples";

export default function Mock() {
  return <WidgetFixture name="JobWidget" props={jobSucceeded} />;
}
