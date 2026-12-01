import { WidgetFixture } from "../cardFixture";
import { projectsEmpty } from "@/mock/projectSamples";

export default function Mock() {
  return <WidgetFixture name="ProjectsWidget" props={projectsEmpty} />;
}
