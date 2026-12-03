// Made-up data only: this repo is public, so no live event, task, list or place names.
const LONG = "A very long title that keeps going and never stops ".repeat(6).trim();

const today = new Date();
today.setHours(0, 0, 0, 0);

/** 1:50 pm today, the time the mockup's calendar is drawn at. */
export const CAL_NOW = new Date(today.getFullYear(), today.getMonth(), today.getDate(), 13, 50).getTime();

const pad = (n: number) => String(n).padStart(2, "0");
const date = (day: number) => {
  const d = new Date(today.getFullYear(), today.getMonth(), today.getDate() + day);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};
const at = (day: number, hour: number) =>
  new Date(today.getFullYear(), today.getMonth(), today.getDate() + day, Math.floor(hour), Math.round((hour % 1) * 60)).toISOString();

let n = 0;
const ev = (title: string, day: number, from: number, to: number, location: string | null = null) => ({
  id: `sample-event-${++n}`,
  title,
  start: at(day, from),
  end: at(day, to),
  all_day: false,
  location,
});
const allDay = (title: string, day: number) => ({ id: `sample-event-${++n}`, title, start: date(day), end: date(day + 1), all_day: true, location: null });

export const calendarReal = {
  events: [
    allDay("Bins out", 0),
    ev("Standup", 0, 9.5, 9.75),
    ev("Focus block", 0, 10, 12),
    ev("Lunch with a friend", 0, 12.5, 13.25),
    ev("Dentist", 0, 15, 16, "Corner Street Dental"),
    ev("Gym", 0, 18, 19),
  ],
  count: 6,
};

export const calendarDays = {
  events: [
    ev("Dentist", 0, 15, 16, "Corner Street Dental"),
    ev("Gym", 0, 18, 19),
    allDay("Bins out", 1),
    ev("Standup", 1, 9.5, 9.75),
    ev("Haircut", 2, 11, 11.5),
    ev("Dinner with family", 3, 18.5, 20.5),
    ev("Standup", 4, 9.5, 9.75),
    ev("Book club", 6, 19, 21),
  ],
  count: 8,
};

export const calendarEmpty = { events: [], count: 0 };

export const calendarWeekEmpty = { events: [], count: 0, days: 7 };

export const calendarWeekToday = { events: [ev("Dentist", 0, 15, 16, "Corner Street Dental"), ev("Gym", 0, 18, 19)], count: 2, days: 7 };

export const calendarNoEnd = { events: [{ ...ev("Reminder with no end", 0, 16, 16), end: "" }], count: 1 };

export const calendarDone = {
  events: [ev("Standup", 0, 9.5, 9.75), ev("Focus block", 0, 10, 12)],
  count: 2,
};

export const calendarLong = {
  events: [allDay(LONG, 0), allDay("Second all-day event", 0), ev(LONG, 0, 15, 16, LONG), ev(LONG, 0, 17, 18)],
  count: 4,
};

export const calendarOversized = {
  events: Array.from({ length: 14 }, (_, i) => ev(`Meeting ${i + 1}`, 0, 8 + i * 0.75, 8.5 + i * 0.75)),
  count: 14,
};

export const calendarDaysOversized = {
  events: Array.from({ length: 30 }, (_, i) => ev(`Session ${i + 1}`, Math.floor(i / 3), 9 + (i % 3) * 2, 10 + (i % 3) * 2)),
  count: 30,
};

let t = 0;
const task = (title: string, day: number | null, list = "My Tasks", status = "needsAction") => ({
  id: `sample-task-${++t}`,
  title,
  status,
  due: day == null ? null : `${date(day)}T00:00:00.000Z`,
  notes: null,
  list_name: list,
});

export const tasksReal = {
  tasks: [
    task("Renew the bike lock", -2),
    task("Pick up a parcel", 0),
    task("Call about the heater", 0),
    task("Send the rent", 1),
    task("Book train tickets", 4),
    task("Return library books", 6),
    task("Replace a smoke alarm battery", null),
  ],
  count: 7,
};

export const tasksEmpty = { tasks: [], count: 0 };

export const tasksLater = {
  tasks: [task("Send the rent", 2), task("Plan a weekend trip", 20), task("Sort old photos", null)],
  count: 3,
};

export const tasksLong = {
  tasks: [task(LONG, -400, LONG), task(LONG, 0, LONG), task(LONG, null, LONG)],
  count: 3,
};

export const tasksOversized = {
  tasks: Array.from({ length: 40 }, (_, i) => task(`Task ${i + 1}`, i % 5 === 4 ? null : i - 3, i % 2 ? "Home" : "Errands")),
  count: 100,
};
