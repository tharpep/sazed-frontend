import type { AuditMetrics } from "@/api/audit";
import type { IntegrationStatus, Integrations } from "@/api/gateway";

interface Service {
  keys: string[];
  name: string;
  powers: string;
  without: string | ((all: Integrations) => string);
}

export interface ServiceRow extends Service {
  state: "ok" | "off" | "limited" | "unreported";
  problem: string;
}

const SERVICES: Service[] = [
  {
    keys: ["google_calendar", "google_email", "google_tasks", "google_storage"],
    name: "Google Workspace",
    powers: "Calendar, Gmail, Tasks, Drive, Sheets",
    without: "Calendar, Gmail, Tasks, Drive and Sheets won't work.",
  },
  {
    keys: ["anthropic"],
    name: "Anthropic",
    powers: "Claude calls through the gateway",
    without: (all) =>
      all.openrouter?.connected
        ? "Claude calls through the gateway go to OpenRouter instead."
        : "Claude calls through the gateway won't work.",
  },
  {
    keys: ["openrouter"],
    name: "OpenRouter",
    powers: "Other models through the gateway",
    without: "Other models through the gateway won't work.",
  },
  { keys: ["tavily"], name: "Tavily", powers: "Web search and page fetch", without: "Web search and page fetch won't work." },
  { keys: ["gnews"], name: "GNews", powers: "News search", without: "News search runs without GNews results." },
  {
    keys: ["github"],
    name: "GitHub",
    powers: "Repos, issues, PRs",
    without: "Reading repos, issues and PRs, and opening or merging PRs as you, won't work.",
  },
  { keys: ["google_maps"], name: "Google Maps", powers: "Place search", without: "Place search won't work." },
  { keys: ["pushover"], name: "Pushover", powers: "Push notifications", without: "Push notifications won't send." },
  {
    keys: ["proxmox"],
    name: "Proxmox",
    powers: "Homelab status and restarts",
    without: "Homelab status and restarts won't work.",
  },
  {
    keys: ["knowledge_base"],
    name: "Knowledge base",
    powers: "Search, uploads and sources",
    without: "Knowledge base search and uploads won't work.",
  },
  {
    keys: ["database"],
    name: "Postgres",
    powers: "Journal, finance, service history",
    without: "Journal, finance and service history won't work.",
  },
];

const REASONS: [RegExp, string][] = [
  [/refresh token/, "Not signed in"],
  [/api key not configured/, "No API key"],
  [/credentials not configured/, "No credentials"],
  [/^token not configured/, "No token"],
  [/host or read token/, "No host or read token"],
  [/URL not configured/, "No address"],
];

function reason(status: string): string {
  return REASONS.find(([pattern]) => pattern.test(status))?.[1] ?? capitalize(status);
}

function judge(service: Service, status: IntegrationStatus | undefined, all: Integrations): ServiceRow {
  if (!status) return { ...service, state: "unreported", problem: "The gateway didn't report this one." };
  if (!status.connected) {
    const without = typeof service.without === "string" ? service.without : service.without(all);
    return { ...service, state: "off", problem: `${reason(status.status)}. ${without}` };
  }
  if (status.status === "ok") return { ...service, state: "ok", problem: "" };
  const limit = status.status.startsWith("read-only")
    ? "Read-only, no power token. Restarting containers won't work."
    : `${reason(status.status)}.`;
  return { ...service, state: "limited", problem: limit };
}

export function serviceRows(integrations: Integrations): ServiceRow[] {
  return SERVICES.map((service) => {
    const reported = service.keys.map((key) => integrations[key]).filter(Boolean);
    const worst = reported.find((s) => !s.connected) ?? reported.find((s) => s.status !== "ok") ?? reported[0];
    return judge(service, worst, integrations);
  });
}

export function capitalize(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

export function count(n: number): string {
  return n.toLocaleString("en-US");
}

function serviceSentence(rows: ServiceRow[]): string {
  const flagged = rows.filter((r) => r.state !== "ok");
  if (flagged.length === 0) return `All ${rows.length} services are set up.`;
  if (rows.every((r) => r.state === "off")) return "No services are set up.";
  if (flagged.length > 1) return `${flagged.length} of ${rows.length} services need a look.`;
  const [only] = flagged;
  if (only.state === "off") return `${only.name} isn't set up.`;
  if (only.state === "limited") return `${only.name} is limited.`;
  return `${only.name} wasn't reported.`;
}

const SERVER_TOP_LIMIT = 10;

function failureSentence(metrics: AuditMetrics): string {
  const errors = metrics.tools.top_by_error_count;
  const failed = errors.reduce((sum, t) => sum + t.count, 0);
  if (failed === 0) return "";
  const atLeast = errors.length >= SERVER_TOP_LIMIT ? "At least " : "";
  return `${atLeast}${count(failed)} tool ${failed === 1 ? "call" : "calls"} failed.`;
}

export function headline(rows: ServiceRow[], metrics: AuditMetrics | null): string {
  return [serviceSentence(rows), metrics ? failureSentence(metrics) : ""].filter(Boolean).join(" ");
}

export function uptime(seconds: number): string {
  if (seconds < 60) return `gateway up ${Math.round(seconds)} s`;
  if (seconds < 3600) return `gateway up ${Math.floor(seconds / 60)} min`;
  if (seconds < 86_400) return `gateway up ${Math.floor(seconds / 3600)} h`;
  const days = Math.floor(seconds / 86_400);
  return `gateway up ${days} ${days === 1 ? "day" : "days"}`;
}

export function toolLabel(name: string): string {
  return capitalize(name.replace(/_/g, " "));
}

export function percent(rate: number): string {
  return `${Math.floor(rate * 1000) / 10}%`;
}
