import { useCallback, useEffect, useMemo, useState } from "react";
import { ChevronRight, ExternalLink, RefreshCw } from "lucide-react";

import { cn } from "@/lib/utils";
import {
  errorText,
  fetchHost,
  fetchServices,
  type HostStatus,
  type Service,
  type ServiceGroup,
  type ServicesResponse,
} from "@/api/homelab";
import { Button } from "@/components/ui/button";
import { useVisiblePoll } from "@/hooks/useVisiblePoll";
import { useNavStore } from "@/store/navStore";
import { useUiStore } from "@/store/uiStore";
import { ServiceSheet } from "./ServiceSheet";
import { StatusDot, age, checksAreOld, gib, pct, selectedService, statusLine, statusOf, uptime, visibleServices } from "./format";

const REFRESH_MS = 30_000;

function clearOpenService() {
  useNavStore.setState((s) => {
    if (s.open["system:homelab"]?.kind !== "service") return {};
    const open = { ...s.open };
    delete open["system:homelab"];
    return { open };
  });
}

const GROUPS: { key: ServiceGroup; label: string }[] = [
  { key: "sazed", label: "Sazed" },
  { key: "apps", label: "Apps" },
  { key: "infra", label: "Infrastructure" },
];
const RANK = { down: 0, maintenance: 1, unknown: 2, up: 3, planned: 4 } as const;

export function HomelabList({ onMap }: { onMap: () => void }) {
  const [data, setData] = useState<ServicesResponse | null>(null);
  const [host, setHost] = useState<HostStatus | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  const privateRevealed = useUiStore((s) => s.privateRevealed);
  const navOpen = useNavStore((s) => s.open["system:homelab"]);
  const selectedId = navOpen?.kind === "service" ? navOpen.id : null;
  const openService = (id: string) => useNavStore.getState().openItem({ kind: "service", id });
  const closeService = clearOpenService;

  const load = useCallback(async () => {
    setLoading(true);
    const [services, hostResult] = await Promise.allSettled([fetchServices(), fetchHost()]);
    if (services.status === "fulfilled") {
      setData(services.value);
      setError(null);
    } else {
      setError(errorText(services.reason));
    }
    if (hostResult.status === "fulfilled") setHost(hostResult.value);
    else if (services.status === "fulfilled") setHost(null);
    setNow(Date.now());
    setLoading(false);
  }, []);

  useVisiblePoll(load, REFRESH_MS);

  const shown = useMemo(() => visibleServices(data?.services ?? [], privateRevealed), [data, privateRevealed]);
  const grouped = useMemo(() => {
    const services = shown;
    return GROUPS.map((g) => ({
      ...g,
      services: services
        .filter((s) => s.group === g.key)
        .map((s, i) => ({ s, i }))
        .sort((a, b) => RANK[statusOf(a.s)] - RANK[statusOf(b.s)] || a.i - b.i)
        .map(({ s }) => s),
    })).filter((g) => g.services.length > 0);
  }, [shown]);

  const down = shown.filter((s) => statusOf(s) === "down");
  const listed = shown.filter((s) => s.lifecycle !== "planned").length;
  const up = shown.filter((s) => statusOf(s) === "up").length;
  const old = !!error || !data || checksAreOld(data, now);
  const { service: selected, stale } = selectedService(data?.services ?? null, selectedId, privateRevealed);
  useEffect(() => {
    if (stale) closeService();
  }, [stale]);

  const refresh = (
    <Button variant="ghost" size="icon" onClick={load} disabled={loading} aria-label="Refresh" title="Refresh" className="size-11 text-muted-foreground desk:size-9">
      <RefreshCw className={cn("size-4", loading && "animate-spin")} aria-hidden="true" />
    </Button>
  );

  return (
    <div className="flex h-full min-h-0 flex-col bg-bg">
      <div className="min-h-0 flex-1 overflow-y-auto">
        <div className="mx-auto flex w-full max-w-2xl flex-col gap-5 px-4 py-4 pb-[calc(2rem+var(--view-strip-space,0px)+var(--capture-space,0px))]">
          <div className="-mb-2 flex min-w-0 items-center gap-2">
            <Button variant="ghost" onClick={onMap} className="-ml-2 h-11 px-2 text-meta font-normal desk:h-8">
              As a map
            </Button>
            <span className="flex-1" />
            {refresh}
          </div>
          {error && !data && (
            <p className="text-body text-destructive">Couldn't load services: {error}</p>
          )}
          {!data && !error && <p className="text-body text-muted-foreground">Loading…</p>}

          {data && (
            <section aria-label="Summary" className="flex flex-col gap-1">
              {down.length > 0 ? (
                <p className="text-title font-medium text-destructive">
                  {down.length} down: {down.map((s) => s.name).join(", ")}
                </p>
              ) : (
                <p className="text-title font-medium text-ink">
                  {up === listed ? `All ${listed}` : `${up} of ${listed}`} services {old ? "were up at the last check" : "up"}
                </p>
              )}
              <p className="text-caption text-muted-foreground">
                {!data.poller_running
                  ? "Health checks aren't running on the gateway"
                  : !data.last_cycle_at
                    ? "Not checked yet"
                    : age(data.last_cycle_at, now)
                      ? `Checked ${age(data.last_cycle_at, now)} ago`
                      : "Checked just now"}
                {!data.state_available && " · history unavailable (database unreachable)"}
                {error && ` · refresh failed: ${error}`}
              </p>
              {host && (
                <p className="text-caption text-muted-foreground">
                  CPU {host.cpu_percent}% · Memory {gib(host.mem_used_bytes)} /{" "}
                  {gib(host.mem_total_bytes)} GB · Storage{" "}
                  {host.storage
                    .filter((s) => s.active)
                    .map((s) =>
                      s.used_bytes != null && s.total_bytes
                        ? `${s.name} ${gib(s.total_bytes - s.used_bytes)} GB free of ${gib(s.total_bytes)}`
                        : `${s.name} ${pct(s.used_bytes, s.total_bytes)}`
                    )
                    .join(", ")}{" "}
                  {!error && `· Up ${uptime(host.uptime_seconds)}`}
                </p>
              )}
            </section>
          )}

          {grouped.map((group) => (
            <section key={group.key} aria-labelledby={`homelab-${group.key}`}>
              <h2 id={`homelab-${group.key}`} className="px-1 pb-1.5 text-body font-medium text-muted-foreground">
                {group.label}
              </h2>
              <ul className="divide-y divide-border overflow-hidden rounded-lg border border-border">
                {group.services.map((s) => (
                  <ServiceRow key={s.id} service={s} now={now} old={old} onOpen={() => openService(s.id)} />
                ))}
              </ul>
            </section>
          ))}
        </div>
      </div>

      <ServiceSheet
        service={selected}
        shownServices={shown}
        now={now}
        old={old}
        onClose={closeService}
        onChanged={load}
      />
    </div>
  );
}

function ServiceRow({ service: s, now, old, onOpen }: { service: Service; now: number; old: boolean; onOpen: () => void }) {
  const kind = statusOf(s);
  return (
    <li className="flex items-center">
      <Button
        variant="ghost"
        onClick={onOpen}
        className="h-auto min-h-14 min-w-0 flex-1 shrink justify-start gap-3 rounded-none px-3 py-2 text-left font-normal whitespace-normal hover:bg-surface"
      >
        <StatusDot kind={kind} />
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="truncate text-body text-ink">
            {s.name}
            {s.lifecycle === "retiring" && <span className="text-muted-foreground"> · retiring</span>}
          </span>
          <span className={cn("truncate text-caption", kind === "down" ? "text-destructive" : "text-muted-foreground")}>
            {statusLine(s, now, old)}
          </span>
        </span>
        <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
      </Button>
      {s.open_url ? (
        <a
          href={s.open_url}
          target="_blank"
          rel="noreferrer"
          aria-label={`Open ${s.name}`}
          title={`Open ${s.name}`}
          className="flex size-11 shrink-0 items-center justify-center text-muted-foreground transition-colors hover:text-primary"
        >
          <ExternalLink className="size-4" aria-hidden="true" />
        </a>
      ) : (
        <span className="size-11 shrink-0" aria-hidden="true" />
      )}
    </li>
  );
}
