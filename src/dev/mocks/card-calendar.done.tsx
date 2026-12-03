import { TimedFixture } from "../cardFixture";
import { CAL_NOW, calendarDone } from "@/mock/calendarTaskSamples";

export default function Mock() {
  return <TimedFixture name="CalendarWidget" props={calendarDone} now={CAL_NOW} />;
}
