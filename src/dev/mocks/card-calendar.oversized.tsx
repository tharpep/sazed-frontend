import { TimedFixture } from "../cardFixture";
import { CAL_NOW, calendarOversized } from "@/mock/calendarTaskSamples";

export default function Mock() {
  return <TimedFixture name="CalendarWidget" props={calendarOversized} now={CAL_NOW} />;
}
