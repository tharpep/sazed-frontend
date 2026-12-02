import { WidgetFixture } from "../cardFixture";
import { jobsOversized } from "@/mock/homelabSamples";

export default function Mock() {
  return <WidgetFixture name="JobsWidget" props={jobsOversized} />;
}
