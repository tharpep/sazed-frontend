import type { CalendarEvent, EmailMessage } from "@/api/display";
import { hhmm } from "@/features/home/morning";
import { gib, statusOf } from "@/features/homelab/format";
import type { DisplayFeed } from "./useDisplayFeed";

export type Tone = "normal" | "attention" | "problem";

export interface Item {
  key: string;
  when: string;
  title: string;
  meta?: string;
  tone: Tone;
}

export interface Chip {
  key: string;
  label: string;
  tone: Tone;
}

const DAY = 86_400_000;

function dayOffset(d: Date, now: Date): number {
  return Math.round((new Date(d).setHours(0, 0, 0, 0) - new Date(now).setHours(0, 0, 0, 0)) / DAY);
}

export function dayLabel(d: Date, now: Date): string {
  const offset = dayOffset(d, now);
  if (offset <= 0) return "Today";
  if (offset === 1) return "Tomorrow";
  return d.toLocaleDateString("en-US", { weekday: "long" });
}

/** Calendar titles like "Work - (Virtual)" read as "Work, virtual". */
export function eventTitle(e: CalendarEvent): string {
  return e.title.replace(/\s*-\s*\(([^)]+)\)\s*$/, (_, x: string) => `, ${x.toLowerCase()}`);
}

function eventEnd(e: CalendarEvent): number {
  return new Date(e.end).getTime();
}

function upcomingEvents(events: CalendarEvent[] | null, now: Date): CalendarEvent[] {
  return (events ?? [])
    .filter((e) => eventEnd(e) > now.getTime())
    .sort((a, b) => a.start.localeCompare(b.start));
}

export interface DayGroup {
  label: string;
  items: Item[];
}

export function week(feed: DisplayFeed, now: Date): DayGroup[] {
  const groups: DayGroup[] = [];
  for (const e of upcomingEvents(feed.events, now)) {
    const label = dayLabel(new Date(e.start), now);
    let group = groups.find((g) => g.label === label);
    if (!group) groups.push((group = { label, items: [] }));
    group.items.push({
      key: `wk-${e.id}-${e.start}`,
      when: e.all_day ? "All day" : hhmm(e.start),
      title: eventTitle(e),
      tone: "normal",
    });
  }
  return groups;
}

/** `"vercel[bot]" <notifications@github.com>` reads as "Vercel"; anyone else via GitHub's
 * notifications address (Pryce's own CI runs) as "GitHub". */
export function senderName(sender: string): string {
  const name = sender.replace(/<[^>]*>/, "").replace(/"/g, "").trim() || sender;
  const bot = name.match(/^([\w-]+)\[bot\]$/);
  if (bot) return bot[1].charAt(0).toUpperCase() + bot[1].slice(1);
  if (/@github\.com>?$/i.test(sender)) return "GitHub";
  return name;
}

/** GitHub subjects drop "Re:" and the owner: "[tharpep/kelsier] Run failed" reads "kelsier: Run failed". */
export function subjectLine(m: EmailMessage): string {
  return m.subject
    .replace(/^(re|fwd?):\s*/i, "")
    .replace(/^\[(?:[^/\]]+\/)?([^\]]+)\]\s*/, "$1: ")
    .trim();
}

export function mailFrom(messages: EmailMessage[]): string | null {
  if (messages.length < 3) return null;
  const counts = new Map<string, number>();
  for (const m of messages) {
    const key = /@github\.com>?$/i.test(m.sender) ? "GitHub" : senderName(m.sender);
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  const [top, n] = [...counts.entries()].sort((a, b) => b[1] - a[1])[0];
  return n / messages.length >= 0.5 ? top : null;
}

export function chips(feed: DisplayFeed, waiting: number, outdated: boolean, compact: boolean): Chip[] {
  const out: Chip[] = [];
  if (!feed.online) out.push({ key: "offline", label: "Sazed offline", tone: "problem" });
  if (waiting > 0) out.push({ key: "waiting", label: compact ? `${waiting} waiting` : `${waiting} waiting on you`, tone: "attention" });
  if (outdated) out.push({ key: "outdated", label: "Not up to date", tone: "attention" });
  if (feed.mail) out.push({ key: "mail", label: feed.mail.count ? `${feed.mail.count} unread` : "Inbox clear", tone: "normal" });
  if (feed.services) {
    const checked = feed.services.filter((s) => statusOf(s) !== "unknown");
    const down = checked.filter((s) => statusOf(s) === "down").length;
    const up = checked.filter((s) => statusOf(s) === "up").length;
    out.push(
      down
        ? { key: "lab", label: `${down} down`, tone: "problem" }
        : { key: "lab", label: compact ? `${up} up` : `${up} services up`, tone: "normal" }
    );
  }
  return out;
}

/** The night face's one line: the first thing on the calendar after now. */
export function firstThing(feed: DisplayFeed, now: Date): string | null {
  const e = upcomingEvents(feed.events, now).find((x) => !x.all_day && new Date(x.start) > now);
  if (!e) return null;
  const d = new Date(e.start);
  const offset = dayOffset(d, now);
  const day = offset === 0 ? "" : offset === 1 ? " tomorrow" : ` ${d.toLocaleDateString("en-US", { weekday: "long" })}`;
  return `${eventTitle(e).split(",")[0]} at ${hhmm(e.start)}${day}`;
}

export function mailRows(feed: DisplayFeed): Item[] {
  return (feed.mail?.messages ?? [])
    .slice(0, 5)
    .map((m) => ({ key: m.id, when: senderName(m.sender), title: subjectLine(m), tone: "normal" as const }));
}

export function homelabRows(feed: DisplayFeed): Item[] {
  const services = feed.services ?? [];
  const down = services.filter((s) => statusOf(s) === "down");
  const maintenance = services.filter((s) => statusOf(s) === "maintenance");
  const up = services.filter((s) => statusOf(s) === "up").length;
  const rows: Item[] = [
    ...down.map((s) => ({ key: `d-${s.id}`, when: "Down", title: s.name, tone: "problem" as const })),
    ...maintenance.map((s) => ({ key: `m-${s.id}`, when: "Upkeep", title: s.name, tone: "attention" as const })),
    {
      key: "up",
      when: "Services",
      title: down.length || maintenance.length ? `${up} of ${services.length} up` : `All ${up} up`,
      tone: "normal",
    },
  ];
  if (feed.mediaFree != null) rows.push({ key: "media", when: "Media", title: `${gib(feed.mediaFree)} GB free`, tone: "normal" });
  return rows;
}

export interface ScreenLine {
  key: string;
  text: string;
}

export function screenLines(card: string, rows: Item[]): ScreenLine[] {
  return rows.map((r) => ({ key: r.key, text: `${card}: ${r.when} ${r.title}` }));
}
