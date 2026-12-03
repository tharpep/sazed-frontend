import { TimedFixture } from "../cardFixture";
import { CAL_NOW, calendarWeekToday } from "@/mock/calendarTaskSamples";

export default function Mock() {
  return <TimedFixture name="CalendarWidget" props={calendarWeekToday} now={CAL_NOW} />;
}
