import { useCallback, useEffect, useState } from "react";
import { RefreshCw } from "lucide-react";

import { cn } from "@/lib/utils";
import { getMetrics, type AuditMetrics } from "@/api/audit";
import { errorText } from "@/api/homelab";
import {
  fetchGatewayHealth,
  fetchIntegrations,
  type GatewayHealth,
  type Integrations,
} from "@/api/gateway";
import { useNavStore } from "@/store/navStore";

// The four Google integrations share one OAuth client, so they're one row here.
const INTEGRATIONS: { key: string; name: string; powers: string }[] = [
  { key: "google_calendar", name: "Google Workspace", powers: "Calendar, Gmail, Tasks, Drive, Sheets" },
  { key: "anthropic", name: "Anthropic", powers: "Sazed's models, /ai" },
  { key: "openrouter", name: "OpenRouter", powers: "Other models via /ai" },
  { key: "tavily", name: "Tavily", powers: "Web search and page fetch" },
  { key: "gnews", name: "GNews", powers: "News search" },
  { key: "github", name: "GitHub", powers: "Repos, issues, PRs" },
  { key: "google_maps", name: "Google Maps", powers: "Place search" },
  { key: "pushover", name: "Pushover", powers: "Push notifications" },
  { key: "proxmox", name: "Proxmox", powers: "Homelab status and restarts" },
  { key: "knowledge_base", name: "Knowledge base", powers: "RAG search" },
  { key: "database", name: "Postgres", powers: "Journal, finance, service history" },
];

const METRIC_HOURS = 24;

export function GatewayPage() {
  const [integrations, setIntegrations] = useState<Integrations | null>(null);
  const [health, setHealth] = useState<GatewayHealth | null>(null);
  const [metrics, setMetrics] = useState<AuditMetrics | null>(null);
  const [errors, setErrors] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    const [i, h, m] = await Promise.allSettled([
      fetchIntegrations(),
      fetchGatewayHealth(),
      getMetrics(METRIC_HOURS),
    ]);
    const failed: string[] = [];
    if (i.status === "fulfilled") setIntegrations(i.value);
    else failed.push(`integrations: ${errorText(i.reason)}`);
    if (h.status === "fulfilled") setHealth(h.value);
    else failed.push(`gateway: ${errorText(h.reason)}`);
    if (m.status === "fulfilled") setMetrics(m.value);
    else failed.push(`usage: ${errorText(m.reason)}`);
    setErrors(failed);
    setLoading(false);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const rows = INTEGRATIONS.map((d) => ({ ...d, status: integrations?.[d.key] }));
  const missing = rows.filter((r) => r.status && !r.status.connected);
  const known = rows.filter((r) => r.status);

  const refresh = (
    <button
      type="button"
      onClick={() => load()}
      disabled={loading}
      aria-label="Refresh"
      title="Refresh"
      className="-my-2 flex size-11 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-surface hover:text-ink disabled:opacity-50 sm:-my-1 sm:size-9"
    >
      <RefreshCw className={cn("size-4", loading && "animate-spin")} aria-hidden="true" />
    </button>
  );

  return (
    <div className="flex h-full min-h-0 flex-col bg-bg">
      <div className="min-h-0 flex-1 overflow-y-auto">
        <div className="mx-auto flex w-full max-w-2xl flex-col gap-6 px-4 py-4 pb-[calc(2rem+var(--view-strip-space,0px)+var(--capture-space,0px))]">
          {errors.length > 0 && (
            <p className="text-sm text-destructive">Couldn't load {errors.join("; ")}</p>
          )}

          <Section title="Integrations" action={refresh}>
            {integrations && (
              <p className="px-1 text-sm text-ink">
                {known.length - missing.length} of {known.length} connected
                {missing.length > 0 && (
                  <span className="text-muted-foreground"> · not set up: {missing.map((r) => r.name).join(", ")}</span>
                )}
              </p>
            )}
            <ul className="divide-y divide-border overflow-hidden rounded-lg border border-border">
              {rows.map((r) => (
                <li key={r.key} className="flex min-h-[52px] items-center gap-3 px-3 py-2">
                  <span
                    aria-hidden="true"
                    className={cn(
                      "inline-block size-2 shrink-0 rounded-full",
                      !r.status
                        ? "border border-dashed border-muted-foreground" // gateway doesn't report this one
                        : r.status.connected
                          ? "bg-muted-foreground"
                          : "border border-muted-foreground"
                    )}
                  />
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span className="truncate text-sm text-ink">{r.name}</span>
                    <span className="truncate text-xs text-muted-foreground">{r.powers}</span>
                  </span>
                  <span className="shrink-0 text-xs text-muted-foreground">
                    {!r.status ? "…" : r.status.connected ? (r.status.status === "ok" ? "Connected" : r.status.status) : "Not set up"}
                  </span>
                </li>
              ))}
            </ul>
          </Section>

          <Section
            title="Sazed tool calls, last 24 hours"
            action={
              <button
                type="button"
                onClick={() => useNavStore.getState().go("system", "activity")}
                className="-my-3 min-h-11 text-xs text-primary hover:underline sm:my-0 sm:min-h-0"
              >
                Open Activity
              </button>
            }
          >
            {metrics && (
              <>
                <p className="px-1 text-sm text-ink">
                  {metrics.tools.total_calls} calls
                  {metrics.tools.success_rate != null && (
                    <span className="text-muted-foreground">
                      {" "}· {Math.round(metrics.tools.success_rate * 100)}% succeeded · median{" "}
                      {metrics.tools.duration_ms_p50} ms · p95 {metrics.tools.duration_ms_p95} ms
                    </span>
                  )}
                </p>
                <Table
                  rows={metrics.tools.top_by_call_count.slice(0, 6).map((t) => [t.tool_name, `${t.count}`])}
                  empty="No tool calls in the last 24 hours."
                />
                {metrics.tools.top_by_error_count.length > 0 && (
                  <p className="px-1 text-xs text-destructive">
                    Errors:{" "}
                    {metrics.tools.top_by_error_count.map((t) => `${t.tool_name} (${t.count})`).join(", ")}
                  </p>
                )}
              </>
            )}
          </Section>

          {health && (
            <Section title="What the gateway can do">
              <ul className="divide-y divide-border overflow-hidden rounded-lg border border-border">
                {health.endpoints.map((e) => (
                  <li key={e.path} className="flex flex-col gap-0.5 px-3 py-2">
                    <span className="flex items-baseline justify-between gap-3">
                      <code className="text-sm text-ink">{e.path}</code>
                      {e.provider && <span className="truncate text-xs text-muted-foreground">{e.provider}</span>}
                    </span>
                    <span className="text-xs text-muted-foreground">{e.description}</span>
                  </li>
                ))}
              </ul>
            </Section>
          )}
        </div>
      </div>
    </div>
  );
}

function Section({ title, action, children }: { title: string; action?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-2" aria-label={title}>
      <div className="flex items-center justify-between gap-2 px-1">
        <h2 className="text-sm font-medium text-muted-foreground">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}

function Table({ rows, empty }: { rows: [string, string][]; empty: string }) {
  if (rows.length === 0) return <p className="px-1 text-sm text-muted-foreground">{empty}</p>;
  return (
    <ul className="divide-y divide-border overflow-hidden rounded-lg border border-border text-sm">
      {rows.map(([a, b]) => (
        <li key={a} className="flex items-center gap-3 px-3 py-2">
          <span className="min-w-0 flex-1 truncate text-ink">{a}</span>
          <span className="shrink-0 text-muted-foreground">{b}</span>
        </li>
      ))}
    </ul>
  );
}
