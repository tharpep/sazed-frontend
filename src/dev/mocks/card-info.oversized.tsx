import { WidgetFixture } from "../cardFixture";
import { infoOversized } from "@/mock/infoJobSamples";

export default function Mock() {
  return <WidgetFixture name="InfoCard" props={infoOversized} />;
}
