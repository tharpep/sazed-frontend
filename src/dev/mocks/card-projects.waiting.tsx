import { WidgetFixture } from "../cardFixture";
import { projectsWaiting } from "@/mock/projectSamples";

export default function Mock() {
  return <WidgetFixture name="ProjectsWidget" props={projectsWaiting} />;
}
