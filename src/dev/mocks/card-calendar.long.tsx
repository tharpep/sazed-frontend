import { TimedFixture } from "../cardFixture";
import { CAL_NOW, calendarLong } from "@/mock/calendarTaskSamples";

export default function Mock() {
  return <TimedFixture name="CalendarWidget" props={calendarLong} now={CAL_NOW} />;
}
