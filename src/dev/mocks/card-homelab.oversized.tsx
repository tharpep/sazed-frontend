import { WidgetFixture } from "../cardFixture";
import { homelabOversized } from "@/mock/homelabSamples";

export default function Mock() {
  return <WidgetFixture name="HomelabWidget" props={homelabOversized} />;
}
