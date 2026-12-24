import type { Automation, RunStatus } from "@/api/automations";

const WAITING: Partial<Record<RunStatus, number>> = { needs_approval: 0, error: 1, missed: 2 };

function needsYou(a: Automation): boolean {
  if (a.last_status === "needs_approval" || a.last_status === "error") return true;
  return a.enabled && a.last_status === "missed";
}

const time = (iso: string | null, missing: number) => (iso ? Date.parse(iso) : missing);

export function groupAutomations(items: Automation[]) {
  const rank = (a: Automation) => WAITING[a.last_status!] ?? 3;
  return {
    waiting: items
      .filter(needsYou)
      .sort((a, b) => rank(a) - rank(b) || time(b.last_run_at, 0) - time(a.last_run_at, 0)),
    upNext: items
      .filter((a) => a.enabled && !needsYou(a))
      .sort((a, b) => time(a.next_run_at, Infinity) - time(b.next_run_at, Infinity)),
    paused: items.filter((a) => !a.enabled && !needsYou(a)),
  };
}
