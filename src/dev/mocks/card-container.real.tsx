import { WidgetFixture } from "../cardFixture";
import { containerReal } from "@/mock/homelabSamples";

export default function Mock() {
  return <WidgetFixture name="ContainerWidget" props={containerReal} />;
}
