import { TimedFixture } from "../cardFixture";
import { CAL_NOW, calendarWeekEmpty } from "@/mock/calendarTaskSamples";

export default function Mock() {
  return <TimedFixture name="CalendarWidget" props={calendarWeekEmpty} now={CAL_NOW} />;
}
