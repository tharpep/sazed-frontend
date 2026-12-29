import type { Back, Day, NoteBack, Returns, Rhythm, Routine, RoutineDraft, Unit } from "@/api/returns";
import { localDay } from "@/features/home/swaps";

const DAY_MS = 86_400_000;
const WEEK = 7;
const TICKS_FOR_A_HABIT = 3;
const NOTICEABLE = 0.2;

export const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

const dateOf = (day: Day) => {
  const [y, m, d] = day.split("-").map(Number);
  return new Date(y, m - 1, d);
};

export const addDays = (day: Day, n: number): Day => {
  const d = dateOf(day);
  d.setDate(d.getDate() + n);
  return localDay(d);
};

const addMonths = (day: Day, n: number): Day => {
  const d = dateOf(day);
  const last = new Date(d.getFullYear(), d.getMonth() + n + 1, 0).getDate();
  return localDay(new Date(d.getFullYear(), d.getMonth() + n, Math.min(d.getDate(), last)));
};

export const daysBetween = (from: Day, to: Day) => Math.round((dateOf(to).getTime() - dateOf(from).getTime()) / DAY_MS);

const plural = (n: number, one: string) => `${n} ${one}${n === 1 ? "" : "s"}`;

export function longDay(day: Day, today: Day): string {
  const d = dateOf(day);
  const far = Math.abs(daysBetween(today, day)) > 300;
  return `${WEEKDAYS[d.getDay()]} ${d.getDate()} ${MONTHS[d.getMonth()]}${far ? ` ${d.getFullYear()}` : ""}`;
}

export function shortDay(day: Day, today: Day): string {
  const n = daysBetween(today, day);
  if (n === 0) return "Today";
  if (n === 1) return "Tomorrow";
  if (n === -1) return "Yesterday";
  const d = dateOf(day);
  const far = Math.abs(n) > 300;
  return `${WEEKDAYS[d.getDay()].slice(0, 3)} ${d.getDate()} ${MONTHS[d.getMonth()].slice(0, 3)}${far ? ` ${d.getFullYear()}` : ""}`;
}

export const lower = (day: string) => day.replace(/^(Today|Tomorrow|Yesterday)$/, (word) => word.toLowerCase());

export interface Choice {
  label: string;
  on: Day;
}

export function choices(today: Day): Choice[] {
  const weekday = dateOf(today).getDay();
  const isWeekend = weekday === 0 || weekday === 6;
  const saturday = addDays(today, ((6 - weekday + WEEK) % WEEK || WEEK) as number);
  return [
    { label: isWeekend ? "Next weekend" : "This weekend", on: saturday },
    { label: "In a month", on: addMonths(today, 1) },
  ];
}

const ordinal = (n: number) => {
  const ending = n > 3 && n < 21 ? "th" : (["th", "st", "nd", "rd"][n % 10] ?? "th");
  return `${n}${ending}`;
};

const UNIT_ONE: Record<Unit, string> = { days: "day", weeks: "week", months: "month" };

export function rhythmText(rhythm: Rhythm): string {
  if (rhythm.from === "weekday") return `Every ${WEEKDAYS[rhythm.weekday]}`;
  if (rhythm.from === "monthday") {
    if (rhythm.day === 31) return "The last day of every month";
    return `The ${ordinal(rhythm.day)} of every month${rhythm.day > 28 ? ", or its last day" : ""}`;
  }
  return rhythm.every === 1 ? `Every ${UNIT_ONE[rhythm.unit]}` : `Every ${rhythm.every} ${rhythm.unit}`;
}

function occurrence(rhythm: Exclude<Rhythm, { from: "done" }>, start: Day): Day {
  if (rhythm.from === "weekday") return addDays(start, (rhythm.weekday - dateOf(start).getDay() + WEEK) % WEEK);
  const d = dateOf(start);
  const inMonth = (offset: number) => {
    const last = new Date(d.getFullYear(), d.getMonth() + offset + 1, 0).getDate();
    return localDay(new Date(d.getFullYear(), d.getMonth() + offset, Math.min(rhythm.day, last)));
  };
  return inMonth(0) >= start ? inMonth(0) : inMonth(1);
}

export function firstNext({ rhythm, last_done }: Pick<RoutineDraft, "rhythm" | "last_done">, today: Day): Day {
  if (rhythm.from !== "done") return occurrence(rhythm, today);
  if (last_done === null) return today;
  if (rhythm.unit === "months") return addMonths(last_done, rhythm.every);
  return addDays(last_done, rhythm.every * (rhythm.unit === "weeks" ? WEEK : 1));
}

const later = (a: Day, b: Day) => (a > b ? a : b);

export function nextAfter({ rhythm, next }: Pick<Routine, "rhythm" | "next">, today: Day): Day {
  if (rhythm.from === "done") return firstNext({ rhythm, last_done: today }, today);
  return occurrence(rhythm, later(addDays(next, 1), today));
}

export function caughtUp(routine: Routine, today: Day): Routine {
  const { rhythm } = routine;
  if (rhythm.from === "done" || routine.next >= today) return routine;
  const newer = occurrence(rhythm, addDays(routine.next, 1));
  return addDays(newer, -1) <= today ? caughtUp({ ...routine, next: newer }, today) : routine;
}

export const sameTiming = (a: Pick<RoutineDraft, "rhythm" | "last_done">, b: Pick<RoutineDraft, "rhythm" | "last_done">) =>
  JSON.stringify([Object.entries(a.rhythm).sort(), a.last_done]) === JSON.stringify([Object.entries(b.rhythm).sort(), b.last_done]);

const isFixed = (r: Routine) => r.rhythm.from !== "done";

const showsFrom = (back: Back): Day => (back.kind === "note" ? back.on : isFixed(back) ? addDays(back.next, -1) : back.next);

export const isBack = (back: Back, today: Day) => showsFrom(back) <= today;

const dayOf = (back: Back) => (back.kind === "note" ? back.on : back.next);
const order = (back: Back, today: Day) => {
  if (back.kind === "routine" && !isFixed(back)) return 2;
  return back.kind === "routine" && back.next >= today ? 0 : 1;
};

export function backToday({ notes, routines }: Returns, today: Day): Back[] {
  return [...notes, ...routines]
    .filter((b) => isBack(b, today))
    .sort((a, b) => order(a, today) - order(b, today) || dayOf(a).localeCompare(dayOf(b)) || a.title.localeCompare(b.title));
}

const MONTH = 30.4;

function spanOf(rhythm: Rhythm): number {
  if (rhythm.from === "weekday") return WEEK;
  if (rhythm.from === "monthday") return MONTH;
  return rhythm.every * (rhythm.unit === "months" ? MONTH : rhythm.unit === "weeks" ? WEEK : 1);
}

function missedText(next: Day, today: Day): string {
  return daysBetween(next, today) < WEEK ? `Was ${WEEKDAYS[dateOf(next).getDay()]}` : `Was ${shortDay(next, today)}`;
}

export function left(routine: Routine, today: Day): number {
  const { rhythm, next } = routine;
  const togo = daysBetween(today, next);
  if (togo <= 0) return 0;
  return Math.min(1, togo / spanOf(rhythm));
}

export function whenText(routine: Routine, today: Day): string {
  const n = daysBetween(today, routine.next);
  if (n < 0 && isFixed(routine)) return missedText(routine.next, today);
  if (n <= 0) return isFixed(routine) ? "Today" : "Due";
  if (n === 1) return "Tomorrow";
  if (n < 14) return `${n} days`;
  if (n < 60) return plural(Math.round(n / WEEK), "week");
  return plural(Math.round(n / MONTH), "month");
}

export function whyText(back: Back, today: Day): string {
  if (back.kind === "note") return `Back ${back.on === today ? "today" : `since ${shortDay(back.on, today).replace("Yesterday", "yesterday")}`}. Saved ${lower(shortDay(back.saved, today))}`;
  if (isFixed(back)) {
    return `${whenText(back, today)}. ${rhythmText(back.rhythm)}`;
  }
  return `Due. ${lastText(back, today)}`;
}

export const dayWord = (back: Back, today: Day): string | null => (back.kind === "routine" && isFixed(back) ? whenText(back, today) : null);

export const lastText = ({ last_done }: Pick<Routine, "last_done">, today: Day) =>
  last_done ? `Last done ${lower(shortDay(last_done, today))}` : "Not done yet";

export function realGap({ rhythm, gaps }: Routine): number | null {
  if (rhythm.from !== "done" || gaps.length < TICKS_FOR_A_HABIT) return null;
  const set = spanOf(rhythm);
  const mine = Math.round([...gaps].sort((a, b) => a - b)[Math.floor(gaps.length / 2)]);
  return Math.abs(mine - set) / set > NOTICEABLE ? mine : null;
}

export const byNext = (routines: Routine[]) =>
  [...routines].sort((a, b) => a.next.localeCompare(b.next) || a.title.localeCompare(b.title));

export const bySoonest = (notes: NoteBack[]) => [...notes].sort((a, b) => a.on.localeCompare(b.on));
