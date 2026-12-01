import { WidgetFixture } from "../cardFixture";
import { projectOversized } from "@/mock/projectSamples";

export default function Mock() {
  return <WidgetFixture name="ProjectWidget" props={projectOversized} />;
}
