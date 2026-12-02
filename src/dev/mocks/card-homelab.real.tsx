import { WidgetFixture } from "../cardFixture";
import { homelabReal } from "@/mock/homelabSamples";

export default function Mock() {
  return <WidgetFixture name="HomelabWidget" props={homelabReal} />;
}
