import { useState, type ReactNode } from "react";
import { ChevronDown, ChevronRight, ChevronUp, RefreshCw } from "lucide-react";

import type { AuditMetrics } from "@/api/audit";
import type { GatewayEndpoint } from "@/api/gateway";
import { Fold, ListRow, ListSection, Note, Page, PageBody, SectionHead } from "@/components/system";
import { ToolsRow } from "@/components/shell/ToolsRow";
import { dayLabel, ms, shortClock } from "@/features/activity/format";
import { useIsMobile } from "@/hooks/useIsMobile";
import { cn } from "@/lib/utils";
import { useNavStore } from "@/store/navStore";

import { capitalize, count, headline, percent, serviceRows, toolLabel, uptime, type ServiceRow } from "./services";
import { useSources, type Source } from "./useSources";

const FAILED_SHOWN = 3;

export function IntegrationsPage() {
  const isMobile = useIsMobile();
  const { integrations, health, metrics, loading, load } = useSources();

  const rows = integrations.data ? serviceRows(integrations.data) : [];
  const flagged = rows.filter((r) => r.state !== "ok");
  const working = rows.filter((r) => r.state === "ok");
  const failures = [
    ...gatewayFailures(integrations, health),
    ...(metrics.failed ? [partFailure("Sazed's tool calls", metrics)] : []),
  ];
  const firstLoad = loading && failures.length === 0 && !integrations.data;

  const summary = firstLoad ? (
    <div className="min-w-0">
      <p className="text-title text-ink-2" role="status">
        Checking services and tool calls…
      </p>
      <Bar className="my-0.5 h-3 w-40" />
    </div>
  ) : integrations.data && integrations.at ? (
    <div className="min-w-0">
      <p className="text-title font-medium text-balance text-ink">{headline(rows, metrics.data)}</p>
      <p className="text-caption text-muted-foreground">
        <span className="whitespace-nowrap">Checked {when(integrations.at)}</span>
        {health.data && (
          <>
            {" · "}
            <span className="whitespace-nowrap">{uptime(health.data.uptime_seconds)}</span>
          </>
        )}
      </p>
    </div>
  ) : undefined;

  return (
    <Page>
      <PageBody className="gap-4 pt-3 md:pt-6">
        <div className="-mb-3">
          <ToolsRow
            picker={summary}
            action={{
              label: loading ? "Checking…" : failures.length > 0 ? "Try again" : "Check again",
              icon: RefreshCw,
              onClick: () => void load(),
            }}
          />
        </div>

        {failures.length > 0 && (
          <Note tone="err" role="alert">
            {failures.map((f) => (
              <span key={f.problem} className="block">
                <b className="font-medium text-err">{f.problem}</b> {f.detail}
              </span>
            ))}
          </Note>
        )}

        {firstLoad ? (
          <Loading isMobile={isMobile} />
        ) : (
          <div className="grid items-start gap-5 lg:grid-cols-2">
            <div className="flex min-w-0 flex-col gap-5">
              {flagged.length > 0 && <NeedsALook rows={flagged} noneSetUp={flagged.every((r) => r.state === "off") && working.length === 0} />}
              {metrics.data && <ToolCalls metrics={metrics.data} />}
            </div>
            <div className="flex min-w-0 flex-col gap-3">
              {working.length > 0 && (
                <div className="flex flex-col gap-1.5">
                  <Fold title="Set up" summary={working.length} defaultOpen={!isMobile}>
                    <FoldRows>
                      {working.map((r) => (
                        <ListRow
                          key={r.name}
                          flush
                          title={r.name}
                          description={isMobile ? r.powers : undefined}
                          meta={isMobile ? undefined : r.powers}
                        />
                      ))}
                    </FoldRows>
                  </Fold>
                  <p className="px-0.5 text-caption text-muted-foreground">
                    Set up means the settings are filled in. This page doesn't test them.
                  </p>
                </div>
              )}
              {metrics.data && metrics.data.tools.top_by_call_count.length > 0 && (
                <Fold title="Most used tools" summary={metrics.data.tools.top_by_call_count.length} defaultOpen={!isMobile}>
                  <FoldRows>
                    {metrics.data.tools.top_by_call_count.map((t) => (
                      <ListRow key={t.tool_name} flush wrap title={<ToolName name={t.tool_name} />} meta={count(t.count)} />
                    ))}
                  </FoldRows>
                </Fold>
              )}
              {health.data && <Capabilities endpoints={health.data.endpoints} />}
            </div>
          </div>
        )}
      </PageBody>
    </Page>
  );
}

interface Failure {
  problem: string;
  detail: string;
}

function when(at: Date): string {
  const iso = at.toISOString();
  const day = dayLabel(iso);
  if (day === "Today") return shortClock(iso);
  return `${day === "Yesterday" ? "yesterday" : day} ${shortClock(iso)}`;
}

function partFailure(what: string, source: Source<unknown>): Failure {
  return { problem: `Couldn't load ${what}.`, detail: source.at ? `Showing the answer from ${when(source.at)}.` : "" };
}

function gatewayFailures(status: Source<unknown>, abilities: Source<unknown>): Failure[] {
  const parts: [string, Source<unknown>][] = [
    ["service status", status],
    ["what the gateway can do", abilities],
  ];
  const failed = parts.filter(([, source]) => source.failed);
  if (failed.length < parts.length) return failed.map(([what, source]) => partFailure(what, source));
  const missing = parts.filter(([, source]) => !source.at).map(([what]) => what);
  const stale = parts.flatMap(([what, source]) => (source.at ? [`${what} from ${when(source.at)}`] : []));
  const sentences = [
    missing.length > 0 ? `${capitalize(missing.join(" and "))} didn't load.` : "",
    stale.length > 0 ? `Showing ${stale.join(" and ")}.` : "",
  ];
  return [{ problem: "Couldn't reach the gateway.", detail: sentences.filter(Boolean).join(" ") }];
}

function Loading({ isMobile }: { isMobile: boolean }) {
  return (
    <div aria-hidden="true" className="grid items-start gap-5 lg:grid-cols-2">
      <div className="flex min-w-0 flex-col gap-5">
        <PlaceholderList rows={1} />
        <PlaceholderList rows={3} />
      </div>
      {isMobile ? (
        <div className="flex min-w-0 flex-col gap-3">
          {[0, 1, 2].map((i) => (
            <div key={i} className="flex h-11.5 items-center rounded-lg border border-line bg-surface px-3">
              <Bar className="h-3 w-1/3" />
            </div>
          ))}
        </div>
      ) : (
        <PlaceholderList rows={8} oneLine />
      )}
    </div>
  );
}

function PlaceholderList({ rows, oneLine }: { rows: number; oneLine?: boolean }) {
  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <Bar className="my-1 h-3 w-32" />
      <div className="flex flex-col divide-y divide-line rounded-lg border border-line bg-surface">
        {Array.from({ length: rows }, (_, i) => (
          <div key={i} className="flex flex-col gap-2 px-3 py-3.5 md:px-4">
            <Bar className="h-3 w-2/5" />
            {!oneLine && <Bar className="h-3 w-3/5" />}
          </div>
        ))}
      </div>
    </div>
  );
}

function Bar({ className }: { className: string }) {
  return <span aria-hidden="true" className={cn("block animate-pulse rounded bg-raised motion-reduce:animate-none", className)} />;
}

function NeedsALook({ rows, noneSetUp }: { rows: ServiceRow[]; noneSetUp: boolean }) {
  return (
    <section className="flex flex-col gap-1.5" aria-label="Needs a look">
      <SectionHead title="Needs a look" count={rows.length} />
      {noneSetUp && <p className="px-0.5 text-meta text-ink-2">Add keys to the gateway's settings, then check again.</p>}
      <ListSection>
        {rows.map((r) => (
          <ListRow
            key={r.name}
            leading={<span className="size-2 rounded-full bg-warn" aria-hidden="true" />}
            title={r.name}
            detail={r.problem}
          />
        ))}
      </ListSection>
    </section>
  );
}

function ToolCalls({ metrics }: { metrics: AuditMetrics }) {
  const [showAll, setShowAll] = useState(false);
  const { total_calls, success_rate, duration_ms_p50, duration_ms_p95, top_by_error_count } = metrics.tools;
  const failed = showAll ? top_by_error_count : top_by_error_count.slice(0, FAILED_SHOWN);
  const extra = top_by_error_count.length - FAILED_SHOWN;
  const hasFailures = top_by_error_count.length > 0;
  const calls = new Map(metrics.tools.top_by_call_count.map((t) => [t.tool_name, t.count]));

  const openActivity = () => {
    const nav = useNavStore.getState();
    nav.setSub("system:activity", hasFailures ? "errors" : "all");
    nav.go("system", "activity");
  };

  return (
    <section className="flex flex-col gap-1.5" aria-label="Sazed's tool calls, last 24 hours">
      <SectionHead title="Sazed's tool calls, last 24 hours" />
      <ListSection>
        {total_calls === 0 ? (
          <ListRow flush wrap title="No tool calls" detail="Each tool Sazed runs is counted here." />
        ) : (
          <ListRow
            flush
            wrap
            title={
              success_rate === null
                ? `${count(total_calls)} calls`
                : `${percent(success_rate)} of ${count(total_calls)} calls succeeded`
            }
            detail={
              duration_ms_p50 !== null &&
              duration_ms_p95 !== null &&
              `Half took under ${ms(duration_ms_p50)}, 95% under ${ms(duration_ms_p95)}.`
            }
          />
        )}
        {failed.map((t) => (
          <ListRow
            key={t.tool_name}
            flush
            wrap
            title={<ToolName name={t.tool_name} />}
            meta={<span className="text-err">{failedOf(t.count, calls.get(t.tool_name))}</span>}
          />
        ))}
        {extra > 0 && (
          <ListRow
            flush
            title={<TapLabel className="text-primary">{showAll ? "Show fewer" : `${extra} more`}</TapLabel>}
            meta={showAll ? <ChevronUp className="size-4" aria-hidden="true" /> : <ChevronDown className="size-4" aria-hidden="true" />}
            expanded={showAll}
            onClick={() => setShowAll(!showAll)}
          />
        )}
        <ListRow
          flush
          title={<TapLabel className="text-primary">{hasFailures ? "See errors in Activity" : "Open Activity"}</TapLabel>}
          meta={<ChevronRight className="size-4" aria-hidden="true" />}
          onClick={openActivity}
        />
      </ListSection>
    </section>
  );
}

function failedOf(failed: number, total: number | undefined): string {
  return total === undefined ? `${count(failed)} failed` : `${count(failed)} of ${count(total)} failed`;
}

function Capabilities({ endpoints }: { endpoints: GatewayEndpoint[] }) {
  return (
    <Fold title="What the gateway can do" summary={endpoints.length}>
      <FoldRows>
        {endpoints.map((e) => (
          <ListRow
            key={e.path}
            flush
            wrap
            title={e.description.replace("(stub)", "(not built yet)")}
            description={e.provider}
            meta={<code className="font-mono">{e.path}</code>}
          />
        ))}
      </FoldRows>
    </Fold>
  );
}

function TapLabel({ children, className }: { children: ReactNode; className: string }) {
  return <span className={cn("flex min-h-6 items-center desk:min-h-5", className)}>{children}</span>;
}

function ToolName({ name }: { name: string }) {
  return <span className="[overflow-wrap:anywhere]">{toolLabel(name)}</span>;
}

function FoldRows({ children }: { children: ReactNode }) {
  return <div className="-mx-3 -my-2 flex flex-col divide-y divide-line md:-mx-4">{children}</div>;
}
