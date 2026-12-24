import type { AuditMetrics } from "@/api/audit";
import type { GatewayHealth, IntegrationStatus, Integrations } from "@/api/gateway";

export type DataSet = "real" | "worst" | "empty" | "error" | "loading";

const ok = (): IntegrationStatus => ({ connected: true, status: "ok", last_check: new Date().toISOString() });
const off = (status: string): IntegrationStatus => ({ connected: false, status, last_check: null });

const KEYS = [
  "google_calendar", "google_email", "google_tasks", "google_storage", "pushover", "anthropic", "openrouter",
  "proxmox", "tavily", "github", "gnews", "google_maps", "knowledge_base", "database",
];

const every = (make: (key: string) => IntegrationStatus): Integrations => Object.fromEntries(KEYS.map((k) => [k, make(k)]));

export function integrationsFor(set: DataSet): Integrations {
  if (set === "empty") return every(() => off("api key not configured"));
  if (set === "worst") {
    return {
      ...every(ok),
      google_calendar: off("not authenticated (no refresh token)"),
      google_email: off("not authenticated (no refresh token)"),
      google_tasks: off("not authenticated (no refresh token)"),
      google_storage: off("not authenticated (no refresh token)"),
      proxmox: { ...ok(), status: "read-only (no power token)" },
      openrouter: off("api key not configured"),
      knowledge_base: off("knowledge base address or key not configured"),
      pushover: off("credentials not configured"),
    };
  }
  return { ...every(ok), gnews: off("api key not configured") };
}

const TOOLS = ["search_knowledge_base", "board_project", "get_calendar_events", "web_search", "read_vault_note", "homelab_overview", "send_notification", "list_tasks"];

const WORST_CALLS = [4_100, 2_600, 1_900, 1_400, 1_000, 700, 450, 268];
const WORST_FAILED = [1_210, 900, 660, 450, 260, 121];
const sum = (counts: number[]) => counts.reduce((total, n) => total + n, 0);
const worstName = (i: number) => (i === 1 ? "gateway_multi_search_with_bias_signals_and_sources" : TOOLS[i]);

export function metricsFor(set: DataSet): AuditMetrics {
  const none = set === "empty";
  const worst = set === "worst";
  return {
    since: new Date(Date.now() - 86_400_000).toISOString(),
    llm: { total_calls: 0, total_input_tokens: 0, total_output_tokens: 0, total_cost_usd: 0, by_model: {}, by_purpose: {} },
    tools: {
      total_calls: none ? 0 : worst ? sum(WORST_CALLS) : 214,
      success_rate: none ? null : worst ? 1 - sum(WORST_FAILED) / sum(WORST_CALLS) : 0.986,
      duration_ms_p50: none ? null : worst ? 2_840 : 312,
      duration_ms_p95: none ? null : worst ? 48_210 : 2_105,
      top_by_call_count: none
        ? []
        : TOOLS.map((tool_name, i) => (worst ? { tool_name: worstName(i), count: WORST_CALLS[i] } : { tool_name, count: 61 - i * 7 })),
      top_by_error_count: none
        ? []
        : worst
          ? WORST_FAILED.map((count, i) => ({ tool_name: worstName(i), count }))
          : [{ tool_name: "web_search", count: 3 }],
    },
  };
}

const ENDPOINTS: [string, string, string | null][] = [
  ["/health", "Gateway status and API directory", null],
  ["/health/integrations", "Integration connection status", null],
  ["/calendar", "Calendar events", "Google Calendar"],
  ["/tasks", "Task lists and tasks", "Google Tasks"],
  ["/email", "Read, search and draft email", "Gmail"],
  ["/storage", "Drive files and folders", "Google Drive"],
  ["/sheets", "Spreadsheets", "Google Sheets"],
  ["/places", "Place search and details", "Google Maps"],
  ["/search", "Web search and page fetch", "Tavily"],
  ["/multi-search", "News and social search with bias signals", "GNews, Google News RSS, HN, RSS"],
  ["/github", "Repos, issues, PRs, code", "GitHub"],
  ["/kb", "Knowledge base search, uploads and sources", "KB service"],
  ["/journal", "Work contribution journal", "Postgres"],
  ["/finance", "Accounts, balances, bills and income", "Postgres"],
  ["/notify", "Push notifications", "Pushover"],
  ["/ai", "LLM proxy (OpenAI-compatible)", "Anthropic, OpenRouter"],
  ["/homelab", "Host, containers, service health", "Proxmox"],
  ["/mcp", "MCP tools for Claude and agy", null],
  ["/context", "Aggregated context snapshot (stub)", null],
  ["/webhooks", "Webhook ingestion (stub)", null],
];

export function healthFor(set: DataSet): GatewayHealth {
  return {
    status: "ok",
    version: "1.0.0",
    uptime_seconds: set === "worst" ? 42 : 486_000,
    endpoints: ENDPOINTS.map(([path, description, provider]) => ({ path, description, provider })),
  };
}
