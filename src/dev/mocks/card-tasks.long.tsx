import { WidgetFixture } from "../cardFixture";
import { tasksLong } from "@/mock/calendarTaskSamples";

export default function Mock() {
  return <WidgetFixture name="TaskWidget" props={tasksLong} />;
}
