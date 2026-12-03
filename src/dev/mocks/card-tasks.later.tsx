import { WidgetFixture } from "../cardFixture";
import { tasksLater } from "@/mock/calendarTaskSamples";

export default function Mock() {
  return <WidgetFixture name="TaskWidget" props={tasksLater} />;
}
