import { WidgetFixture } from "../cardFixture";
import { containerLong } from "@/mock/homelabSamples";

export default function Mock() {
  return <WidgetFixture name="ContainerWidget" props={containerLong} />;
}
