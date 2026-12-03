import { TimedFixture } from "../cardFixture";
import { CAL_NOW, calendarNoEnd } from "@/mock/calendarTaskSamples";

export default function Mock() {
  return <TimedFixture name="CalendarWidget" props={calendarNoEnd} now={CAL_NOW} />;
}
