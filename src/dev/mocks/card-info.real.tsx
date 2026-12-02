import { WidgetFixture } from "../cardFixture";
import { infoReal } from "@/mock/infoJobSamples";

export default function Mock() {
  return <WidgetFixture name="InfoCard" props={infoReal} />;
}
