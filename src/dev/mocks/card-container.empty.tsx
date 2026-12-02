import { WidgetFixture } from "../cardFixture";
import { containerEmpty } from "@/mock/homelabSamples";

export default function Mock() {
  return <WidgetFixture name="ContainerWidget" props={containerEmpty} />;
}
