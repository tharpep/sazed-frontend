import { WidgetFixture } from "../cardFixture";
import { projectEmpty } from "@/mock/projectSamples";

export default function Mock() {
  return <WidgetFixture name="ProjectWidget" props={projectEmpty} />;
}
