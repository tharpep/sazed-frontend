import { useEffect, useState } from "react";

import {
  ASKING,
  BUCKET_S,
  PULSE_BUCKETS,
  SOURCES,
  START_MS,
  askingFor,
  pulse,
  sourceId,
  toUnit,
  type ActivityEvent,
  type Unit,
} from "./data";

/** Simulated seconds per real second: one 25-second bucket passes every 1.25 s, so the pulses visibly move. */
export const SIM_SPEED = 20;
const TICK_MS = (BUCKET_S * 1000) / SIM_SPEED;
const START_S = Math.floor(START_MS / 1000);

/** Mean events per bucket for each unit. Zero is a stalled unit. Fixture only: the real feed supplies the events. */
const RATE: Record<string, number> = { "s-4f2a": 6.5, "s-91c0": 5, "j-35": 1.2, "a-vault": 3.5, "a-backup": 0 };
/** How long the stalled unit had been silent when the page opened. */
const STALLED_FOR_S: Record<string, number> = { "a-backup": 22 * 60 };

interface Sim {
  nowS: number;
  seed: number;
  events: Record<string, ActivityEvent[]>;
}

function advance(sim: Sim): Sim {
  let seed = sim.seed;
  const rnd = () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const nowS = sim.nowS + BUCKET_S;
  const events: Sim["events"] = {};
  SOURCES.forEach((source, i) => {
    const id = sourceId(source);
    const wave = 0.7 + 0.5 * Math.sin(nowS / (80 + i * 23) + i * 1.7);
    const mean = RATE[id] * wave;
    const count = Math.max(0, Math.round(mean + (rnd() - 0.5) * mean));
    const fresh = Array.from({ length: count }, () => ({ ts: nowS - rnd() * BUCKET_S, kind: "tool" }));
    events[id] = [...(sim.events[id] ?? []), ...fresh].filter((e) => nowS - e.ts < PULSE_BUCKETS * BUCKET_S);
  });
  return { nowS, seed, events };
}

function warm(): Sim {
  let sim: Sim = { nowS: START_S - (PULSE_BUCKETS + 1) * BUCKET_S, seed: 7, events: {} };
  for (let i = 0; i <= PULSE_BUCKETS; i++) sim = advance(sim);
  return sim;
}

export interface NeedsYou {
  text: string;
  source: string;
  waitedS: number;
}

export interface LiveBoard {
  units: Unit[];
  needs: NeedsYou | null;
  /** Seconds since the last event, ticking every second. A fixture cycle: the real figure comes from the event feed. */
  agoS: number;
  nowMs: number;
}

export function useLiveBoard({ waiting }: { waiting: boolean }): LiveBoard {
  const [sim, setSim] = useState(warm);
  const [secs, setSecs] = useState(0);

  useEffect(() => {
    const bucket = setInterval(() => setSim(advance), TICK_MS);
    const second = setInterval(() => setSecs((s) => s + 1), 1000);
    return () => {
      clearInterval(bucket);
      clearInterval(second);
    };
  }, []);

  const nowMs = START_MS + secs * 1000;
  const units = SOURCES.map((source) => {
    const id = sourceId(source);
    const stalled = STALLED_FOR_S[id];
    return toUnit(source, nowMs, pulse(sim.events[id] ?? [], sim.nowS), stalled === undefined ? null : stalled + secs);
  });
  const asked = waiting ? askingFor(ASKING, nowMs) : null;
  const needs = asked ? { text: asked.text, source: "Claude session", waitedS: asked.waitedS } : null;
  return { units, needs, agoS: (secs + 2) % 6, nowMs };
}
