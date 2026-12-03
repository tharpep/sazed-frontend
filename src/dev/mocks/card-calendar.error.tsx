import { ErrorFixture } from "../cardFixture";

export default function Mock() {
  return <ErrorFixture name="CalendarWidget" isErrorText={"calendar_today failed: 502 Google Calendar API error"} badProps={{ events: [{ id: "x", title: "No times" }] }} />;
}
