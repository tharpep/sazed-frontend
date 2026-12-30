import { HUB_VIEWS } from "@/nav/hubViews";

import { DATA_SETS, type DataSet } from "../morning/data";

export const DEVICES = ["phone", "pc", "wall"] as const;
export type Device = (typeof DEVICES)[number];
export type Opens = Record<Device, number>;

export const WAYS = [
  ["share", "Share sheet"],
  ["key", "Save key"],
  ["typed", "Typed"],
  ["link", "A link"],
] as const;
type Way = (typeof WAYS)[number][0];

export const BUZZ_STEPS = [
  ["reached", "Reached you"],
  ["opened", "Opened"],
  ["wrong", "Marked wrong"],
] as const;
type BuzzStep = (typeof BUZZ_STEPS)[number][0];

export interface Week<T> {
  now: T;
  before: T | null;
}

export interface Use {
  from: string;
  to: string;
  opens: Week<Record<string, Opens>>;
  notes: Week<Record<Way, number>> | null;
  buzzes: Week<Record<BuzzStep, number>> | null;
}

export const DISPLAY_KEY = "display";

const KEYS: string[] = [...HUB_VIEWS.flatMap((hub) => hub.views.map((view) => `${hub.id}:${view.id}`)), DISPLAY_KEY];

type Row = [phone: number, pc: number, wall?: number];

const table = (rows: Record<string, Row>): Record<string, Opens> =>
  Object.fromEntries(Object.entries(rows).map(([key, [phone, pc, wall = 0]]) => [key, { phone, pc, wall }]));

const day = (offset: number) => {
  const d = new Date();
  d.setDate(d.getDate() + offset);
  return d.toISOString();
};

const REAL: Use = {
  from: day(-6),
  to: day(0),
  opens: {
    now: table({
      "home:home": [58, 14],
      "chat:list": [7, 2],
      "chat:conversation": [34, 9],
      "work:now": [9, 6],
      "work:board": [23, 18],
      "work:projects": [3, 6],
      "work:plans": [1, 7],
      "agents:runs": [4, 7],
      "agents:automations": [1, 2],
      "system:homelab": [8, 3],
      "system:activity": [4, 2],
      "system:buzzes": [11, 1],
      "system:usage": [0, 3],
      "library:notes": [29, 8],
      "library:returns": [4, 0],
      "apps:apps": [2, 1],
      display: [0, 0, 12],
    }),
    before: table({
      "home:home": [41, 12],
      "chat:list": [9, 3],
      "chat:conversation": [27, 11],
      "work:now": [12, 9],
      "work:board": [19, 14],
      "work:projects": [6, 8],
      "work:plans": [0, 5],
      "agents:runs": [3, 9],
      "agents:automations": [2, 1],
      "agents:profiles": [0, 2],
      "system:homelab": [14, 6],
      "system:activity": [6, 3],
      "system:buzzes": [2, 0],
      "system:usage": [0, 4],
      "library:notes": [18, 7],
      "library:journal": [3, 0],
      "apps:apps": [3, 0],
      display: [0, 0, 9],
    }),
  },
  notes: { now: { share: 14, key: 9, typed: 6, link: 3 }, before: { share: 8, key: 11, typed: 9, link: 0 } },
  buzzes: { now: { reached: 23, opened: 14, wrong: 2 }, before: { reached: 31, opened: 12, wrong: 6 } },
};

const many = (base: number): Record<string, Opens> =>
  Object.fromEntries(
    KEYS.filter((_, i) => i % 7 !== 3).map((key, i) => [
      key,
      { phone: (base * (i + 3)) % 9973, pc: (base * (i + 5)) % 4999, wall: key === DISPLAY_KEY || i % 4 === 0 ? (base * (i + 1)) % 997 : 0 },
    ])
  );

const WORST: Use = {
  ...REAL,
  opens: { now: { ...many(1873), "home:home": { phone: 12480, pc: 3912, wall: 804 } }, before: many(911) },
  notes: null,
  buzzes: { now: { reached: 1284, opened: 3, wrong: 1102 }, before: null },
};

const EMPTY: Use = { ...REAL, opens: { now: {}, before: null }, notes: null, buzzes: null };

export function readSet(value: string | null): DataSet {
  return DATA_SETS.find((s) => s === value) ?? "real";
}

export function createUseLoad(set: DataSet, failRefresh: boolean) {
  let loads = 0;
  return async (): Promise<Use> => {
    loads += 1;
    await new Promise((done) => setTimeout(done, loads === 1 ? 0 : 600));
    if (set === "loading") return new Promise<Use>(() => {});
    if (set === "error" || set === "broken" || (failRefresh && loads > 1)) throw new Error("no answer");
    return set === "worst" ? WORST : set === "empty" ? EMPTY : REAL;
  };
}
