import { WidgetFixture } from "../cardFixture";
import { homelabEmpty } from "@/mock/homelabSamples";

export default function Mock() {
  return <WidgetFixture name="HomelabWidget" props={homelabEmpty} />;
}
