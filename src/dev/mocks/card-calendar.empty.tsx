import { TimedFixture } from "../cardFixture";
import { CAL_NOW, calendarEmpty } from "@/mock/calendarTaskSamples";

export default function Mock() {
  return <TimedFixture name="CalendarWidget" props={calendarEmpty} now={CAL_NOW} />;
}
