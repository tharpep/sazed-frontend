import { WidgetFixture } from "../cardFixture";
import { infoLong } from "@/mock/infoJobSamples";

export default function Mock() {
  return <WidgetFixture name="InfoCard" props={infoLong} />;
}
