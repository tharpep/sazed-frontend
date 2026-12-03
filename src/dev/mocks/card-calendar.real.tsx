import { TimedFixture } from "../cardFixture";
import { CAL_NOW, calendarReal } from "@/mock/calendarTaskSamples";

export default function Mock() {
  return <TimedFixture name="CalendarWidget" props={calendarReal} now={CAL_NOW} />;
}
