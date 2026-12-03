import { WidgetFixture } from "../cardFixture";
import { tasksEmpty } from "@/mock/calendarTaskSamples";

export default function Mock() {
  return <WidgetFixture name="TaskWidget" props={tasksEmpty} />;
}
