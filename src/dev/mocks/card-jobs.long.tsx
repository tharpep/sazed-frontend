import { WidgetFixture } from "../cardFixture";
import { jobsLong } from "@/mock/homelabSamples";

export default function Mock() {
  return <WidgetFixture name="JobsWidget" props={jobsLong} />;
}
