import { WidgetFixture } from "../cardFixture";
import { containerOversized } from "@/mock/homelabSamples";

export default function Mock() {
  return <WidgetFixture name="ContainerWidget" props={containerOversized} />;
}
