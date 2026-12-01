import { WidgetFixture } from "../cardFixture";
import { projectsOversized } from "@/mock/projectSamples";

export default function Mock() {
  return <WidgetFixture name="ProjectsWidget" props={projectsOversized} />;
}
