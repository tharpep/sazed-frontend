import { WidgetFixture } from "../cardFixture";
import { storageReal } from "@/mock/homelabSamples";

export default function Mock() {
  return <WidgetFixture name="StorageWidget" props={storageReal} />;
}
