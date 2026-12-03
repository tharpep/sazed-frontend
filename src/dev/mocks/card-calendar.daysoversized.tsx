import { TimedFixture } from "../cardFixture";
import { CAL_NOW, calendarDaysOversized } from "@/mock/calendarTaskSamples";

export default function Mock() {
  return <TimedFixture name="CalendarWidget" props={calendarDaysOversized} now={CAL_NOW} />;
}
