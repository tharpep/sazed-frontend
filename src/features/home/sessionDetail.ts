import { useCallback, useSyncExternalStore } from "react";

import { ApiError } from "@/api/client";
import { getSession, type SessionDetail } from "@/api/sessions";
import { useLiveLoad } from "@/hooks/useLiveLoad";
import type { News } from "@/lib/liveStream";

// One cache and one throttle for every reader of GET /sessions/{id} (the steps sheet and the
// card sheet's Now), so a sheet open over Home never doubles the requests for an id.
const EVERY_MS = 10_000;
const CONNECTED_MS = 30_000;
const AGAIN_MS = 1000;

export interface DetailState {
  detail: SessionDetail | null;
  /** "gone" is a 404, never asked again; "failed" is tried again after EVERY_MS. */
  error: "gone" | "failed" | null;
}

interface Entry extends DetailState {
  at: number;
  heard: string | null;
  seq: number;
  inflight: boolean;
  why?: News | Event;
  stale?: boolean;
}

const EMPTY: DetailState = { detail: null, error: null };
const cache = new Map<string, Entry>();
const listeners = new Set<() => void>();
const snapshots = new Map<string, DetailState>();
let version = 0;

function emit(id: string) {
  const e = cache.get(id);
  snapshots.set(id, e ? { detail: e.detail, error: e.error } : EMPTY);
  version += 1;
  for (const l of listeners) l();
}

export function loadSessionDetail(id: string, heard: string | null = null) {
  const now = Date.now();
  const e = cache.get(id);
  // A 404 during a Sazed redeploy must not hide a session until reload: a newer last-heard time
  // asks again.
  const gone = e?.error === "gone" && (heard === null || heard === e.heard);
  if (e && (e.inflight || (!e.stale && (gone || now - e.at < EVERY_MS)))) return;
  if (e && !e.stale && heard !== null && e.heard === heard && e.detail) return;
  const seq = (e?.seq ?? 0) + 1;
  cache.set(id, { detail: e?.detail ?? null, error: e?.error ?? null, at: now, heard: e?.heard ?? null, seq, inflight: true, why: e?.why });
  getSession(id).then(
    (detail) => {
      const cur = cache.get(id);
      // An answer older than the newest request must not overwrite it.
      if (!cur || cur.seq !== seq) return;
      cache.set(id, { ...cur, detail, error: null, heard: detail.last_heard_at, inflight: false });
      emit(id);
      if (cur.stale) setTimeout(() => loadSessionDetail(id), AGAIN_MS);
    },
    (err) => {
      const cur = cache.get(id);
      if (!cur || cur.seq !== seq) return;
      const gone = err instanceof ApiError && err.status === 404;
      cache.set(id, { ...cur, error: gone ? "gone" : "failed", heard: heard ?? cur.heard, at: Date.now(), inflight: false });
      emit(id);
      if (cur.stale) setTimeout(() => loadSessionDetail(id), AGAIN_MS);
    }
  );
}

function outdate(id: string, why: News | Event) {
  const e = cache.get(id);
  if (e && e.why !== why) cache.set(id, { ...e, why, stale: true });
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function read(id: string | null): DetailState {
  return id ? (snapshots.get(id) ?? EMPTY) : EMPTY;
}

export function useSessionDetail(id: string | null): DetailState {
  const state = useSyncExternalStore(subscribe, () => read(id));
  const load = useCallback(
    (why?: News | Event) => {
      if (!id) return;
      if (why) outdate(id, why);
      loadSessionDetail(id);
    },
    [id]
  );
  const hears = (news: News) => !!id && news.kind === "sessions" && news.ids.includes(id);
  useLiveLoad(load, { hears, quickMs: EVERY_MS, slowMs: CONNECTED_MS, enabled: !!id });
  return state;
}
