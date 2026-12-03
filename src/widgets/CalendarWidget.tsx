import { useEffect, useState } from "react";

import type { CalendarEvent } from "@/api/display";
import { cn } from "@/lib/utils";

import { CardAnswer, CardFrame, CardHeader, CardSection, MoreLine, Num } from "./card/frame";

const ROWS = 4;
const RANGE_ROWS = 6;
const STRIP_START = 7;
const STRIP_END = 21;
const TICKS = [9, 12, 15, 18];
const MIN = 60_000;
const NO_END_HOURS = 0.5;

interface Timed {
  event: CalendarEvent;
  start: Date;
  end: Date;
  day: string;
}

/** A local calendar date; an all-day date ("2026-12-02") is read as local midnight, never UTC. */
export function parseWhen(value: string): Date {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  return m ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])) : new Date(value);
}

const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
const dayKey = (d: Date) => startOfDay(d).getTime().toString();
const clock = (d: Date) => d.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" }).toLowerCase();
const dayName = (d: Date) => d.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" });
const hourOf = (d: Date) => d.getHours() + d.getMinutes() / 60;

function duration(start: Date, end: Date): string {
  const mins = Math.max(0, Math.round((end.getTime() - start.getTime()) / MIN));
  if (mins < 60) return `${mins}m`;
  const h = Math.floor(mins / 60);
  return mins % 60 ? `${h}h ${mins % 60}m` : `${h}h`;
}

/** "in 25 m", "in 1 h 10 m", "in 3 h". */
export function until(ms: number): string {
  const mins = Math.max(1, Math.ceil(ms / MIN));
  if (mins < 60) return `in ${mins} m`;
  const h = Math.floor(mins / 60);
  return mins % 60 ? `in ${h} h ${mins % 60} m` : `in ${h} h`;
}

/** Events with parsed times, each filed under its start day or today, whichever is later. */
function timeline(events: readonly CalendarEvent[], now: Date): Timed[] {
  const today = startOfDay(now).getTime();
  return events
    .map((event) => {
      const start = parseWhen(event.start);
      const end = parseWhen(event.end || event.start);
      return { event, start, end, day: dayKey(new Date(Math.max(today, startOfDay(start).getTime()))) };
    })
    .filter((t) => !Number.isNaN(t.start.getTime()))
    .sort((a, b) => a.start.getTime() - b.start.getTime());
}

/** True when the events reach past today: get_events over several days rather than calendar_today. */
export function spansDays(events: readonly CalendarEvent[], now: Date): boolean {
  const today = dayKey(now);
  return timeline(events, now).some((t) => t.day !== today);
}

function dayLabel(key: string, now: Date): string {
  const day = new Date(Number(key));
  const diff = Math.round((day.getTime() - startOfDay(now).getTime()) / 86_400_000);
  return diff === 0 ? "Today" : diff === 1 ? "Tomorrow" : dayName(day);
}

/** A minute clock, so the now line and "in N m" move while the card is open. */
function useNow(fixed?: number): Date {
  const [tick, setTick] = useState(() => Date.now());
  useEffect(() => {
    if (fixed != null) return;
    const id = setInterval(() => setTick(Date.now()), MIN);
    return () => clearInterval(id);
  }, [fixed]);
  return new Date(fixed ?? tick);
}

/** The calendar as a day (calendar_today) or as several days grouped by day (get_events over a range). */
export function CalendarWidget({ events, days, now: fixed }: { events: CalendarEvent[]; days?: number | null; now?: number }) {
  const now = useNow(fixed);
  const range = days != null ? days > 1 : spansDays(events, now);
  return range ? <RangeCard events={events} days={days} now={now} /> : <DayCard events={events} now={now} />;
}

function EventRow({ t, label }: { t: Timed; label: string }) {
  return (
    <div title={t.event.title} className="flex min-w-0 items-center gap-2.5 py-[3px]">
      <Num className="w-16 flex-none text-card-ink-3">{label}</Num>
      <span className="min-w-0 flex-1 truncate">{t.event.title}</span>
      {!t.event.all_day && t.end > t.start && <Num className="flex-none text-card-ink-3">{duration(t.start, t.end)}</Num>}
    </div>
  );
}

function DayCard({ events, now }: { events: CalendarEvent[]; now: Date }) {
  const all = timeline(events, now);
  const allDay = all.filter((t) => t.event.all_day);
  const timed = all.filter((t) => !t.event.all_day);
  const left = timed.filter((t) => t.end > now);
  const done = timed.length - left.length;
  const next = left[0];
  const shown = left.slice(0, ROWS);
  const more = left.length - shown.length;

  let answer = "No events left today";
  let tail: string[] = done > 0 ? [`${done} earlier done`] : [];
  if (next) {
    const on = next.start <= now;
    answer = on ? `${next.event.title} now` : `${next.event.title} at ${clock(next.start)}`;
    tail = [on ? `until ${clock(next.end)}` : until(next.start.getTime() - now.getTime()), next.event.location ?? ""];
  }

  return (
    <CardFrame>
      <CardHeader right={allDay.length ? <AllDay titles={allDay.map((t) => t.event.title)} /> : undefined}>Today · {dayName(now)}</CardHeader>
      <CardAnswer className="line-clamp-2" tail={tail.filter(Boolean).join(" · ") || undefined}>
        {answer}
      </CardAnswer>
      {timed.length > 0 && <DayStrip events={timed} now={now} />}
      {shown.length > 0 && (
        <>
          <CardSection>Left today</CardSection>
          {shown.map((t) => (
            <EventRow key={t.event.id} t={t} label={clock(t.start)} />
          ))}
        </>
      )}
      {(more > 0 || (next && done > 0)) && (
        <MoreLine>{[more > 0 && `+${more} more`, next && done > 0 && `${done} earlier ${done === 1 ? "event" : "events"} done`].filter(Boolean).join(" · ")}</MoreLine>
      )}
    </CardFrame>
  );
}

function AllDay({ titles }: { titles: string[] }) {
  return (
    <span title={titles.join(", ")} className="flex max-w-44 min-w-0 gap-1">
      <span className="min-w-0 truncate">{titles[0]}</span>
      {titles.length > 1 && <span className="flex-none">+{titles.length - 1}</span>}
    </span>
  );
}

const x = (hour: number) => ((Math.max(STRIP_START, Math.min(STRIP_END, hour)) - STRIP_START) / (STRIP_END - STRIP_START)) * 100;
const tickLabel = (hour: number) => String(((hour + 11) % 12) + 1);

/** 7 am to 9 pm: an info-tint block per event, an err line at now, hour ticks under it. */
function DayStrip({ events, now }: { events: Timed[]; now: Date }) {
  const today = startOfDay(now).getTime();
  const hours = (d: Date) => (startOfDay(d).getTime() < today ? 0 : startOfDay(d).getTime() > today ? 24 : hourOf(d));
  const nowHour = hourOf(now);
  const blocks = events
    .map((t) => ({ t, from: x(hours(t.start)), to: x(t.end > t.start ? hours(t.end) : hours(t.start) + NO_END_HOURS) }))
    .filter((b) => b.to > b.from);
  return (
    <div className="mt-1 mb-1" data-day-strip>
      <div className="relative h-[22px]">
        {TICKS.map((h) => (
          <span key={h} className="absolute inset-y-0 border-l border-card-line" style={{ left: `${x(h)}%` }} />
        ))}
        {blocks.map(({ t, from, to }) => (
          <div
            key={t.event.id}
            title={`${clock(t.start)} ${t.event.title}`}
            data-block={t.end <= now ? "past" : "left"}
            className={cn("absolute inset-y-0.5 rounded border-l-2 border-card-info-fill bg-card-info-tint", t.end <= now && "opacity-50")}
            style={{ left: `${from}%`, width: `calc(${to - from}% - 1px)` }}
          />
        ))}
        {nowHour >= STRIP_START && nowHour <= STRIP_END && (
          <div data-now className="absolute -inset-y-0.5 w-0.5 bg-card-err-fill" style={{ left: `${x(nowHour)}%` }} />
        )}
      </div>
      <div className="relative h-4 font-mono text-caption text-card-ink-3 tabular-nums">
        {TICKS.map((h) => (
          <span key={h} className="absolute -translate-x-1/2" style={{ left: `${x(h)}%` }}>
            {tickLabel(h)}
          </span>
        ))}
      </div>
    </div>
  );
}

function RangeCard({ events, days, now }: { events: CalendarEvent[]; days?: number | null; now: Date }) {
  const all = timeline(events, now).filter((t) => t.end > now || (t.event.all_day && t.day === dayKey(now)));
  const next = all.find((t) => !t.event.all_day) ?? all[0];
  const shown = all.slice(0, RANGE_ROWS);
  const more = all.length - shown.length;
  const groups = [...new Set(shown.map((t) => t.day))];
  const last = all[all.length - 1];

  let tail: string | undefined;
  if (next) {
    const soon = !next.event.all_day && next.day === dayKey(now);
    tail = [next.event.all_day && "all day", soon ? (next.start <= now ? `until ${clock(next.end)}` : until(next.start.getTime() - now.getTime())) : dayLabel(next.day, now), next.event.location].filter(Boolean).join(" · ");
  }

  return (
    <CardFrame>
      <CardHeader right={`${all.length} ${all.length === 1 ? "event" : "events"}`}>
        Calendar · {dayName(now)}
        {last && last.day !== dayKey(now) ? ` – ${dayName(new Date(Number(last.day)))}` : ""}
      </CardHeader>
      <CardAnswer className="line-clamp-2" tail={tail}>
        {!next ? (days != null ? `No events in the next ${days} days` : "No events left") : next.event.all_day ? next.event.title : next.start <= now ? `${next.event.title} now` : `${next.event.title} at ${clock(next.start)}`}
      </CardAnswer>
      {groups.map((day) => (
        <div key={day} data-day={dayLabel(day, now)}>
          <CardSection>{dayLabel(day, now)}</CardSection>
          {shown
            .filter((t) => t.day === day)
            .map((t) => (
              <EventRow key={t.event.id} t={t} label={t.event.all_day ? "all day" : clock(t.start)} />
            ))}
        </div>
      ))}
      {more > 0 && last && <MoreLine>{`+${more} more · through ${dayName(new Date(Number(last.day)))}`}</MoreLine>}
    </CardFrame>
  );
}
