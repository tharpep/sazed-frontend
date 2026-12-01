import { WidgetFixture } from "../cardFixture";
import { projectWaiting } from "@/mock/projectSamples";

export default function Mock() {
  return <WidgetFixture name="ProjectWidget" props={projectWaiting} />;
}
