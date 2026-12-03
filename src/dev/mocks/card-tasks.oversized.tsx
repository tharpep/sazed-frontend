import { WidgetFixture } from "../cardFixture";
import { tasksOversized } from "@/mock/calendarTaskSamples";

export default function Mock() {
  return <WidgetFixture name="TaskWidget" props={tasksOversized} />;
}
