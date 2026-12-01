import { WidgetFixture } from "../cardFixture";
import { projectsReal } from "@/mock/projectSamples";

export default function Mock() {
  return <WidgetFixture name="ProjectsWidget" props={projectsReal} />;
}
