// @vitest-environment happy-dom
import { createElement, type ComponentType } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import * as s from "@/mock/calendarTaskSamples";

import { spansDays, until } from "./CalendarWidget";
import { getWidget } from "./catalog";

const NOW = s.CAL_NOW;

function draw(name: string, props: object, now = NOW): HTMLElement {
  const def = getWidget(name)!;
  const host = document.createElement("div");
  host.innerHTML = renderToStaticMarkup(createElement(def.component as ComponentType<{ now: number }>, { ...(def.props.parse(props) as object), now }));
  return host;
}

const CALENDAR = [s.calendarReal, s.calendarDays, s.calendarWeekToday, s.calendarWeekEmpty, s.calendarNoEnd, s.calendarEmpty, s.calendarDone, s.calendarLong, s.calendarOversized, s.calendarDaysOversized];
const TASKS = [s.tasksReal, s.tasksEmpty, s.tasksLater, s.tasksLong, s.tasksOversized];

describe("calendar and task card props", () => {
  it("parse every fixture", () => {
    for (const p of CALENDAR) expect(getWidget("CalendarWidget")!.props.safeParse(p).success).toBe(true);
    for (const p of TASKS) expect(getWidget("TaskWidget")!.props.safeParse(p).success).toBe(true);
  });

  it("parse calendar_today and tasks_list as the gateway sends them, nulls included", () => {
    const event = { id: "e", title: "t", start: "2026-12-02T08:30:00-05:00", end: "2026-12-02T16:30:00-05:00", all_day: false, location: null };
    expect(getWidget("CalendarWidget")!.props.safeParse({ events: [event], count: 1 }).success).toBe(true);
    const task = { id: "t", title: "t", status: "needsAction", due: null, notes: null, list_name: "l" };
    expect(getWidget("TaskWidget")!.props.safeParse({ count: 1, tasks: [task] }).success).toBe(true);
  });

  /** Every fixture id is a sample id, so a recapture of live ids fails here; titles are checked by eye. */
  it("carry only sample ids", () => {
    for (const p of CALENDAR) for (const e of p.events) expect(e.id).toMatch(/^sample-event-\d+$/);
    for (const p of TASKS) for (const t of p.tasks) expect(t.id).toMatch(/^sample-task-\d+$/);
  });
});

describe("CalendarWidget", () => {
  it("draws today as a strip with a now line, the next event first and only what is left", () => {
    const el = draw("CalendarWidget", s.calendarReal);
    expect(el.textContent).toContain("Dentist at 3:00 pm · in 1 h 10 m · Corner Street Dental");
    expect(el.textContent).toContain("Bins out");
    expect(el.querySelector("[data-day-strip]")).not.toBeNull();
    expect(el.querySelector("[data-now]")).not.toBeNull();
    expect([...el.querySelectorAll<HTMLElement>("[data-block]")].map((b) => b.dataset.block)).toEqual(["past", "past", "past", "left", "left"]);
    expect(el.textContent).toContain("Left today");
    expect(el.textContent).toContain("3 earlier events done");
  });

  it("says an event under way is on now", () => {
    expect(draw("CalendarWidget", s.calendarReal, NOW + 1.5 * 3_600_000).textContent).toContain("Dentist now · until 4:00 pm");
  });

  it("reads one line with no events, and counts what is done once the day is over", () => {
    expect(draw("CalendarWidget", s.calendarEmpty).textContent).toContain("No events left today");
    expect(draw("CalendarWidget", s.calendarEmpty).querySelector("[data-day-strip]")).toBeNull();
    expect(draw("CalendarWidget", s.calendarDone).textContent).toContain("No events left today · 2 earlier done");
  });

  it("cuts what is left today at four rows with a more line", () => {
    const el = draw("CalendarWidget", s.calendarOversized);
    expect(el.textContent).toMatch(/\+2 more · 8 earlier events done/);
  });

  it("groups several days by day, today's past events dropped", () => {
    expect(spansDays(s.calendarDays.events, new Date(NOW))).toBe(true);
    expect(spansDays(s.calendarReal.events, new Date(NOW))).toBe(false);
    const el = draw("CalendarWidget", s.calendarDays);
    expect([...el.querySelectorAll<HTMLElement>("[data-day]")].map((d) => d.dataset.day).slice(0, 3)).toEqual(["Today", "Tomorrow", expect.any(String)]);
    expect(el.querySelector("[data-day-strip]")).toBeNull();
    expect(el.textContent).toContain("Dentist at 3:00 pm · in 1 h 10 m · Corner Street Dental");
    expect(el.textContent).toContain("+2 more · through");
  });

  it("lets days decide the layout over the events' own dates", () => {
    const week = draw("CalendarWidget", s.calendarWeekToday);
    expect(week.querySelector("[data-day-strip]")).toBeNull();
    expect([...week.querySelectorAll<HTMLElement>("[data-day]")].map((d) => d.dataset.day)).toEqual(["Today"]);
    expect(draw("CalendarWidget", { ...s.calendarDays, days: 1 }).querySelector("[data-day-strip]")).not.toBeNull();
    expect(draw("CalendarWidget", { ...s.calendarWeekToday, days: undefined }).querySelector("[data-day-strip]")).not.toBeNull();
  });

  it("says an empty range is empty for the days asked, not just today", () => {
    expect(draw("CalendarWidget", s.calendarWeekEmpty).textContent).toContain("No events in the next 7 days");
    expect(draw("CalendarWidget", { ...s.calendarWeekEmpty, days: 1 }).textContent).toContain("No events left today");
  });

  it("draws an event with no end as a short block and no duration", () => {
    const el = draw("CalendarWidget", s.calendarNoEnd);
    expect(el.querySelectorAll("[data-block]").length).toBe(1);
    expect(el.textContent).not.toContain("0m");
  });

  it("caps a long range at six rows", () => {
    const el = draw("CalendarWidget", s.calendarDaysOversized);
    expect(el.querySelectorAll("[data-day] [title]").length).toBe(6);
    expect(el.textContent).toContain("+22 more");
  });

  it("says how long until an event in hours and minutes", () => {
    expect(until(25 * 60_000)).toBe("in 25 m");
    expect(until(70 * 60_000)).toBe("in 1 h 10 m");
    expect(until(180 * 60_000)).toBe("in 3 h");
  });
});

describe("TaskWidget", () => {
  it("answers with what is due today, a bucket bar and the most urgent rows", () => {
    const el = draw("TaskWidget", s.tasksReal, Date.now());
    expect(el.textContent).toContain("Tasks · My Tasks");
    expect(el.textContent).toContain("7 open");
    expect(el.textContent).toContain("3 for today · 1 of them late");
    expect([...el.querySelectorAll<HTMLElement>("[data-bucket]")].map((b) => b.dataset.bucket)).toEqual(["late", "today", "week", "none"]);
    expect(el.textContent).toContain("2 days late");
    expect(el.textContent).toContain("+3 more · 2 this week · 1 no date");
  });

  it("reads one line with no tasks", () => {
    const el = draw("TaskWidget", s.tasksEmpty, Date.now());
    expect(el.textContent).toContain("No tasks due");
    expect(el.textContent).not.toContain("open");
  });

  it("says nothing is due today when the soonest task is later", () => {
    expect(draw("TaskWidget", s.tasksLater, Date.now()).textContent).toContain("Nothing due today · 1 this week");
  });

  it("counts tasks the tool reported but did not send in the more line", () => {
    const el = draw("TaskWidget", s.tasksOversized, Date.now());
    expect(el.textContent).toContain("100 open");
    expect(el.textContent).toContain("+96 more");
  });

  it("drops completed tasks from the rows and counts them", () => {
    const done = { ...s.tasksReal.tasks[0], id: "sample-task-999", status: "completed" };
    const el = draw("TaskWidget", { tasks: [done], count: 1 }, Date.now());
    expect(el.textContent).toContain("No tasks due · 1 done");
  });
});
