import { WidgetFixture } from "../cardFixture";
import { containerStopped } from "@/mock/homelabSamples";

export default function Mock() {
  return <WidgetFixture name="ContainerWidget" props={containerStopped} />;
}
