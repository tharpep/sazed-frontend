import { WidgetFixture } from "../cardFixture";
import { projectLong } from "@/mock/projectSamples";

export default function Mock() {
  return <WidgetFixture name="ProjectWidget" props={projectLong} />;
}
