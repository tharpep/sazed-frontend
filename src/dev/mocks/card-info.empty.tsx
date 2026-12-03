import { WidgetFixture } from "../cardFixture";
import { infoEmpty } from "@/mock/infoJobSamples";

export default function Mock() {
  return <WidgetFixture name="InfoCard" props={infoEmpty} />;
}
