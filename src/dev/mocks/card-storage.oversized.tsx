import { WidgetFixture } from "../cardFixture";
import { storageOversized } from "@/mock/homelabSamples";

export default function Mock() {
  return <WidgetFixture name="StorageWidget" props={storageOversized} />;
}
