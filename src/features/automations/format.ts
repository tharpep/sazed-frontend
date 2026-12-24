import type { RunStatus } from "@/api/automations";

const DAY_NAMES = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

function clock(hour: number, minute: number): string {
  const suffix = hour < 12 ? "AM" : "PM";
  const h = hour % 12 === 0 ? 12 : hour % 12;
  return `${h}:${String(minute).padStart(2, "0")} ${suffix}`;
}

export function describeCron(cron: string): string {
  const parts = cron.trim().split(/\s+/);
  if (parts.length !== 5) return cron;
  const [min, hour, dom, mon, dow] = parts;

  const everyMin = /^\*\/(\d+)$/.exec(min);
  if (everyMin && hour === "*" && dom === "*" && mon === "*" && dow === "*") {
    return `Every ${everyMin[1]} minutes`;
  }
  if (min === "*" && hour === "*" && dom === "*" && mon === "*" && dow === "*") return "Every minute";
  if (/^\d+$/.test(min) && hour === "*" && dom === "*" && mon === "*" && dow === "*") {
    return min === "0" ? "Every hour" : `Every hour at :${min.padStart(2, "0")}`;
  }
  if (!/^\d+$/.test(min) || !/^\d+$/.test(hour) || mon !== "*") return cron;

  const at = clock(Number(hour), Number(min));
  if (dom !== "*") return /^\d+$/.test(dom) && dow === "*" ? `Monthly on day ${dom} at ${at}` : cron;
  if (dow === "*") return `Every day at ${at}`;
  if (dow === "1-5") return `Weekdays at ${at}`;
  if (dow === "0,6" || dow === "6,0") return `Weekends at ${at}`;
  const days = dow.split(",");
  if (days.every((d) => /^[0-7]$/.test(d))) {
    const names = days.map((d) => `${DAY_NAMES[Number(d) % 7]}s`);
    const last = names.pop();
    return `${names.length ? `${names.join(", ")} and ${last}` : last} at ${at}`;
  }
  return cron;
}

export function shortWhen(iso: string | null | undefined, timezone: string): string {
  if (!iso) return "";
  return new Date(iso).toLocaleString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZone: timezone,
  });
}

export const RUN_LABEL: Record<RunStatus, string> = {
  running: "Running",
  success: "Done",
  skipped: "Nothing to report",
  needs_approval: "Needs approval",
  error: "Failed",
  missed: "Missed (Sazed was down)",
};

export function ago(iso: string): string {
  const minutes = Math.floor((Date.now() - Date.parse(iso)) / 60_000);
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 48) return `${hours} h ago`;
  return `${Math.floor(hours / 24)} days ago`;
}

export function nextParts(iso: string, timezone: string): { day: string; time: string } {
  const date = new Date(iso);
  const calendarDay = (d: Date) => Date.parse(d.toLocaleDateString("en-CA", { timeZone: timezone }));
  const days = Math.round((calendarDay(date) - calendarDay(new Date())) / 86_400_000);
  const format = (options: Intl.DateTimeFormatOptions) => date.toLocaleString("en-US", { ...options, timeZone: timezone });
  const sameYear = format({ year: "numeric" }) === new Date().toLocaleString("en-US", { year: "numeric", timeZone: timezone });
  const day =
    days <= 0
      ? "Today"
      : days === 1
        ? "Tomorrow"
        : days < 7
          ? format({ weekday: "long" })
          : format({ month: "short", day: "numeric", ...(sameYear ? {} : { year: "numeric" }) });
  return { day, time: format({ hour: "numeric", minute: "2-digit" }) };
}

export function runTone(status: RunStatus | null | undefined): string {
  if (status === "error") return "text-err";
  if (status === "needs_approval") return "font-medium text-ink";
  return "text-muted-foreground";
}

export const TIMEZONES = [
  "America/New_York",
  "America/Chicago",
  "America/Denver",
  "America/Los_Angeles",
  "UTC",
];
