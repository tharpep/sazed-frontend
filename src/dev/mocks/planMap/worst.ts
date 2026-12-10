import { resolveMap, type DraftStop, type MapCard, type MapEdge, type MockPlan, type StopStatus } from "./model";

const LONG = "Supercalifragilisticexpialidocious-configuration-reconciliation";
const STATUSES: StopStatus[] = ["done", "in_flight", "needs_me", "blocked", "next", "planned", "dropped"];

const lanes = Array.from({ length: 8 }, (_, i) => ({
  id: `lane-${i + 1}`,
  name: i === 2 ? `Lane ${i + 1}: ${LONG}` : `Lane ${i + 1}: ${["Gateway", "Worker", "Console", "Knowledge", "Automations", "Notes", "Display", "Board"][i]}`,
  sub: i % 3 === 0 ? "an eighty character lane line that explains what this lane holds and why it is" : undefined,
}));

function cardsFor(kind: number, n: number): MapCard[] {
  const stage: Record<number, MapCard["stage"][]> = {
    0: ["done", "done", "done"],
    1: ["done", "doing", "next"],
    2: ["done", "needs_me", "next"],
    3: ["next", "next"],
    4: ["next"],
    5: ["inbox"],
    6: ["dropped", "dropped"],
  };
  return stage[kind].map((s, j) => ({
    id: `${n.toString(16).padStart(4, "0")}${j}ccc`,
    title: j === 0 && n % 5 === 0 ? `Card with an unbroken ${LONG}${LONG}` : `Card ${j + 1} behind stop ${n}`,
    stage: s,
    ready: kind === 4,
    pr: s === "done" ? `sazed#${300 + n}` : undefined,
  }));
}

const stops: DraftStop[] = Array.from({ length: 80 }, (_, n) => {
  const lane = lanes[Math.floor(n / 10)].id;
  const kind = n % 7;
  const byHand = n % 4 === 3;
  const title = n % 6 === 0 ? `${LONG}`.slice(0, 60) : `Stop ${n + 1}: ${"a fairly long stop title that runs on".slice(0, 20 + (n % 30))}`;
  const stop: DraftStop = {
    id: `stop-${n + 1}`,
    lane,
    title,
    sub: n % 3 === 0 ? "an eighty character stop line that says where this stop stands right now, in full" : `line ${n + 1}`,
    note: n % 9 === 0 ? `${LONG} ${"This note runs to the three hundred character limit so the detail panel has to wrap a long paragraph. ".repeat(2)}`.slice(0, 300) : undefined,
  };
  if (byHand) return { ...stop, status: STATUSES[kind] };
  return {
    ...stop,
    links: [`section:part-${n + 1}`],
    cards: kind === 3 && n % 2 === 0 ? [] : cardsFor(kind, n),
    blocked: kind === 3,
  };
});

stops[11] = {
  ...stops[11],
  links: ["section:part-12", "section:removed-in-v9"],
  dangling: ["section:removed-in-v9"],
  cards: cardsFor(1, 11),
};
stops[22] = {
  ...stops[22],
  ask: {
    question: `Which ${LONG} strategy should the worker use when two plans claim the same branch?`,
    options: ["Keep the first plan's branch", "Rename the second", "Ask in the console every time it happens", LONG],
  },
};

const edges: MapEdge[] = Array.from({ length: 60 }, (_, i) => ({
  from: `stop-${i + 1}`,
  to: `stop-${((i * 7) % 80) + 1 === i + 1 ? ((i + 11) % 80) + 1 : ((i * 7) % 80) + 1}`,
  label: i % 10 === 0 ? `edge label with ${LONG}` : undefined,
}));

export const worstPlan: MockPlan = {
  slug: `p99-${LONG.toLowerCase()}`.slice(0, 60),
  title: `Worst case: ${LONG} plan with eight lanes`,
  state: "draft",
  version: 42,
  updated: "map updated 3m ago",
  sections: {
    "part-12": { title: "Part 12", text: `This section mentions ${LONG} and a table:\n\n| a | b |\n|---|---|\n| 1 | 2 |` },
  },
  map: resolveMap(lanes, stops, edges),
};
