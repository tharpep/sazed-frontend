import { WidgetFixture } from "../cardFixture";
import { homelabDown } from "@/mock/homelabSamples";

export default function Mock() {
  return <WidgetFixture name="HomelabWidget" props={homelabDown} />;
}
