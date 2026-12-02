import { WidgetFixture } from "../cardFixture";
import { jobsReal } from "@/mock/homelabSamples";

export default function Mock() {
  return <WidgetFixture name="JobsWidget" props={jobsReal} />;
}
