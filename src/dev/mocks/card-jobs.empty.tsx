import { WidgetFixture } from "../cardFixture";
import { jobsEmpty } from "@/mock/homelabSamples";

export default function Mock() {
  return <WidgetFixture name="JobsWidget" props={jobsEmpty} />;
}
