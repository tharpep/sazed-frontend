const GIB = 1024 ** 3;

const MIB = 1024 ** 2;
const TIB = 1024 ** 4;

const grouped = (n: number, digits = 0) => n.toLocaleString("en-US", { minimumFractionDigits: digits, maximumFractionDigits: digits });

/** Whole GiB with grouped digits, as the H cards print sizes: "46", "0.4" under one, "3,960". */
export function gb(bytes: number): string {
  const g = bytes / GIB;
  return g > 0 && g < 1 ? g.toFixed(1) : grouped(Math.round(g));
}

/** A size in the unit that reads best: "339 MB", "7.2 GB", "95.7 TB". */
export function size(bytes: number): string {
  if (bytes < GIB) return `${grouped(Math.round(bytes / MIB))} MB`;
  if (bytes < TIB) return `${grouped(bytes / GIB, 1)} GB`;
  return `${grouped(bytes / TIB, 1)} TB`;
}

/** A span of seconds in its largest unit: "<1 min", "14 min", "8 h", "99 d". */
export function span(seconds: number): string {
  const m = Math.floor(Math.max(0, seconds) / 60);
  if (m < 1) return "<1 min";
  if (m < 60) return `${m} min`;
  const h = Math.floor(m / 60);
  return h < 24 ? `${h} h` : `${Math.floor(h / 24)} d`;
}

/** Seconds from an ISO time to now, or null when the time does not parse. */
export function secondsSince(iso: string | null | undefined, now = Date.now()): number | null {
  if (!iso) return null;
  const t = Date.parse(iso);
  return Number.isNaN(t) ? null : (now - t) / 1000;
}

export const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
