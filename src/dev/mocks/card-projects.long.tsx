import { WidgetFixture } from "../cardFixture";
import { projectsLong } from "@/mock/projectSamples";

export default function Mock() {
  return <WidgetFixture name="ProjectsWidget" props={projectsLong} />;
}
