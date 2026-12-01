import { WidgetFixture } from "../cardFixture";
import { projectReal } from "@/mock/projectSamples";

export default function Mock() {
  return <WidgetFixture name="ProjectWidget" props={projectReal} />;
}
