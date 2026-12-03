import { WidgetFixture } from "../cardFixture";
import { tasksReal } from "@/mock/calendarTaskSamples";

export default function Mock() {
  return <WidgetFixture name="TaskWidget" props={tasksReal} />;
}
