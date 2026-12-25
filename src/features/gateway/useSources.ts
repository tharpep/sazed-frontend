import { useCallback, useEffect, useRef, useState } from "react";

import { getMetrics, type AuditMetrics } from "@/api/audit";
import { fetchGatewayHealth, fetchIntegrations, type GatewayHealth, type Integrations } from "@/api/gateway";

export interface Source<T> {
  data: T | null;
  at: Date | null;
  failed: boolean;
}

export const METRIC_HOURS = 24;

const UNLOADED = { data: null, at: null, failed: false };

function settle<T>(previous: Source<T>, result: PromiseSettledResult<T>): Source<T> {
  return result.status === "fulfilled"
    ? { data: result.value, at: new Date(), failed: false }
    : { ...previous, failed: true };
}

export function useSources() {
  const [integrations, setIntegrations] = useState<Source<Integrations>>(UNLOADED);
  const [health, setHealth] = useState<Source<GatewayHealth>>(UNLOADED);
  const [metrics, setMetrics] = useState<Source<AuditMetrics>>(UNLOADED);
  const [loading, setLoading] = useState(true);
  const inFlight = useRef(false);

  const load = useCallback(async () => {
    if (inFlight.current) return;
    inFlight.current = true;
    setLoading(true);
    const [i, h, m] = await Promise.allSettled([fetchIntegrations(), fetchGatewayHealth(), getMetrics(METRIC_HOURS)]);
    setIntegrations((previous) => settle(previous, i));
    setHealth((previous) => settle(previous, h));
    setMetrics((previous) => settle(previous, m));
    setLoading(false);
    inFlight.current = false;
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  return { integrations, health, metrics, loading, load };
}
