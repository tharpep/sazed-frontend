import { WidgetFixture } from "../cardFixture";
import { homelabLong } from "@/mock/homelabSamples";

export default function Mock() {
  return <WidgetFixture name="HomelabWidget" props={homelabLong} />;
}
