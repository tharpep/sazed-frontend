import type { Automation } from "@/api/automations";
import type { Project } from "@/api/projects";

const PROJECTS_SHOWN = 5;

export function projectsByRank(projects: Project[], n = PROJECTS_SHOWN): Project[] {
  return projects
    .filter((p) => p.state === "active" && p.tier !== "parked")
    .sort((a, b) => (a.rank ?? Infinity) - (b.rank ?? Infinity))
    .slice(0, n);
}

export function nextRun(automations: Automation[]): Automation | null {
  return (
    automations
      .filter((a) => a.enabled && a.next_run_at)
      .sort((a, b) => a.next_run_at!.localeCompare(b.next_run_at!))[0] ?? null
  );
}

export function ago(iso: string, now = new Date()): string {
  const mins = Math.max(0, Math.round((now.getTime() - Date.parse(iso)) / 60_000));
  if (mins < 60) return `${mins}m`;
  const hours = Math.round(mins / 60);
  return hours < 48 ? `${hours}h` : `${Math.round(hours / 24)}d`;
}
