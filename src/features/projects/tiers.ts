import type { Project } from "@/api/projects";
import type { ParkedRow } from "@/widgets/ProjectsWidget";

const DAY_MS = 86_400_000;

const byRank = (a: Project, b: Project) => (a.rank ?? Infinity) - (b.rank ?? Infinity);

export function isParked(project: Pick<Project, "tier">): boolean {
  return project.tier === "parked";
}

export function splitProjects(projects: readonly Project[]): { active: Project[]; parked: Project[] } {
  return {
    active: projects.filter((p) => !isParked(p)).sort(byRank),
    parked: projects.filter(isParked).sort(byRank),
  };
}

export function quietText(lastActivityAt: string | null | undefined, now = Date.now()): string {
  if (!lastActivityAt) return "parked";
  const days = Math.max(0, Math.floor((now - Date.parse(lastActivityAt)) / DAY_MS));
  return `quiet ${days} ${days === 1 ? "day" : "days"}`;
}

export function parkedRows(parked: readonly Project[], now = Date.now()): ParkedRow[] {
  return parked.map((project) => ({ project, quiet: quietText(project.last_activity_at, now) }));
}
