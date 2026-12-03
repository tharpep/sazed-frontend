import { WidgetFixture } from "../cardFixture";
import { jobOversized } from "@/mock/infoJobSamples";

export default function Mock() {
  return <WidgetFixture name="JobWidget" props={jobOversized} />;
}
