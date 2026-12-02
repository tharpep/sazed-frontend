import { WidgetFixture } from "../cardFixture";
import { storageLong } from "@/mock/homelabSamples";

export default function Mock() {
  return <WidgetFixture name="StorageWidget" props={storageLong} />;
}
