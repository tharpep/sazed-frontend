import { WidgetFixture } from "../cardFixture";
import { jobLong } from "@/mock/infoJobSamples";

export default function Mock() {
  return <WidgetFixture name="JobWidget" props={jobLong} />;
}
