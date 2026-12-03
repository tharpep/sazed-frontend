import { TimedFixture } from "../cardFixture";
import { CAL_NOW, calendarDays } from "@/mock/calendarTaskSamples";

export default function Mock() {
  return <TimedFixture name="CalendarWidget" props={calendarDays} now={CAL_NOW} />;
}
