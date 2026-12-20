import { useEffect, useRef, useState } from "react";

import type { DoneJob } from "@/api/command";
import {
  BUCKET_S,
  DONE,
  PAUSED_SESSIONS,
  PULSE_BUCKETS,
  RECENT_SHOWN,
  SOURCES,
  START_MS,
  needsFor,
  pulse,
  sourceId,
  toUnit,
  type Blocking,
  type GetSessionStepEvent,
  type GuessedNotBlocking,
  type NeedsMode,
  type Unit,
} from "./data";

export const SIM_SPEED = 5;
const TICK_MS = 200;
const STEP_S = (SIM_SPEED * TICK_MS) / 1000;
const START_S = Math.floor(START_MS / 1000);
const MAX_AGE_S = PULSE_BUCKETS * BUCKET_S + BUCKET_S;

const RATE_PER_BUCKET: Record<string, number> = { "s-4f2a": 6.5, "s-91c0": 0, "dispatch-p31": 2, "job-Research: sandbox options": 2.2 };
const SILENT_AT_START_S: Record<string, number> = { "s-91c0": 22 * 60 };

interface Sim {
  nowS: number;
  seed: number;
  events: Record<string, GetSessionStepEvent[]>;
}

function advance(sim: Sim): Sim {
  let seed = sim.seed;
  const rnd = () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const nowS = sim.nowS + STEP_S;
  const events: Sim["events"] = {};
  for (const source of SOURCES) {
    if (source.kind === "automation") continue;
    const id = sourceId(source);
    const wave = 0.85 + 0.3 * Math.sin(nowS / 90 + id.length);
    const mean = ((RATE_PER_BUCKET[id] ?? 0) * wave * STEP_S) / BUCKET_S;
    const count = Math.floor(mean) + (rnd() < mean - Math.floor(mean) ? 1 : 0);
    const fresh = Array.from({ length: count }, () => ({ ts: nowS - rnd() * STEP_S, kind: "tool" }));
    events[id] = [...(sim.events[id] ?? []), ...fresh].filter((e) => nowS - e.ts < MAX_AGE_S);
  }
  return { nowS, seed, events };
}

function warm(): Sim {
  let sim: Sim = { nowS: START_S - MAX_AGE_S, seed: 7, events: {} };
  while (sim.nowS < START_S) sim = advance(sim);
  return sim;
}

export interface RecentDone {
  rows: DoneJob[];
  moreToday: number;
}

export interface LiveBoard {
  units: Unit[];
  blocking: Blocking[];
  notBlocking: GuessedNotBlocking | null;
  paused: number;
  recent: RecentDone;
  agoS: number;
  nowMs: number;
}

const newestEventTs = (sim: Sim) => Math.max(0, ...Object.values(sim.events).map((list) => list[list.length - 1]?.ts ?? 0));

export function useLiveBoard({ needs }: { needs: NeedsMode }): LiveBoard {
  const [sim, setSim] = useState(warm);
  const latest = useRef(sim);
  const [secs, setSecs] = useState(0);
  const [agoS, setAgoS] = useState(() => Math.floor(latest.current.nowS - newestEventTs(latest.current)));

  useEffect(() => {
    const bucket = setInterval(() => {
      latest.current = advance(latest.current);
      setSim(latest.current);
    }, TICK_MS);
    const second = setInterval(() => {
      setSecs((s) => s + 1);
      setAgoS(Math.max(0, Math.floor(latest.current.nowS - newestEventTs(latest.current))));
    }, 1000);
    return () => {
      clearInterval(bucket);
      clearInterval(second);
    };
  }, []);

  const nowMs = START_MS + secs * 1000;
  const units = SOURCES.map((source) => {
    const id = sourceId(source);
    if (source.kind === "automation") return toUnit(source, nowMs, null, null);
    const list = sim.events[id] ?? [];
    const newest = list[list.length - 1]?.ts;
    const silentS = newest === undefined ? (SILENT_AT_START_S[id] ?? MAX_AGE_S) + secs : sim.nowS - newest;
    return toUnit(source, nowMs, pulse(sim.events[id] ?? [], sim.nowS), silentS);
  });
  const { blocking, notBlocking } = needsFor(needs, nowMs);
  const finished = DONE.succeeded + DONE.failed;
  return {
    units,
    blocking,
    notBlocking,
    paused: PAUSED_SESSIONS.length,
    recent: { rows: DONE.latest.slice(0, RECENT_SHOWN), moreToday: finished - RECENT_SHOWN },
    agoS,
    nowMs,
  };
}
