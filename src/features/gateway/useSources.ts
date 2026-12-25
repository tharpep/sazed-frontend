import { useCallback, useRef, useState } from "react";

import { getMetrics, type AuditMetrics } from "@/api/audit";
import { fetchGatewayHealth, fetchIntegrations, type GatewayHealth, type Integrations } from "@/api/gateway";
import { useVisiblePoll } from "@/hooks/useVisiblePoll";

export interface Source<T> {
  data: T | null;
  at: Date | null;
  failed: boolean;
}

const METRIC_HOURS = 24;
const REFRESH_MS = 5 * 60_000;
const GIVE_UP_MS = 8_000;

const UNLOADED = { data: null, at: null, failed: false };

function inTime<T>(request: (signal: AbortSignal) => Promise<T>): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), GIVE_UP_MS);
  return request(controller.signal).finally(() => clearTimeout(timer));
}

function askAll() {
  return Promise.allSettled([
    inTime(fetchIntegrations),
    inTime(fetchGatewayHealth),
    inTime((signal) => getMetrics(METRIC_HOURS, signal)),
  ]);
}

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
  const cameBack = useRef(false);

  const load = useCallback(async () => {
    if (inFlight.current) return;
    inFlight.current = true;
    setLoading(true);
    cameBack.current = false;
    let answers = await askAll();
    if (cameBack.current && answers.some((a) => a.status === "rejected")) answers = await askAll();
    const [i, h, m] = answers;
    setIntegrations((previous) => settle(previous, i));
    setHealth((previous) => settle(previous, h));
    setMetrics((previous) => settle(previous, m));
    setLoading(false);
    inFlight.current = false;
  }, []);

  const refresh = useCallback(() => {
    cameBack.current = true;
    void load();
  }, [load]);

  useVisiblePoll(refresh, REFRESH_MS);

  return { integrations, health, metrics, loading, load };
}
