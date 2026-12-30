import type { BacklogItem } from "@/api/backlog";
import type { getProjectMap } from "@/api/projectMap";
import type { Project, Wait } from "@/api/projects";

export const wait = (over: Partial<Wait> = {}): Wait => ({
  kind: "merge",
  card_id: "item:aaaa0013",
  step: null,
  part: null,
  title: "Cut a new key",
  short: null,
  text: null,
  since: null,
  ...over,
});

const none = { done: 0, in_flight: 0, needs_me: 0, next: 0 };

export const PROJECT: Project = {
  id: "p-trail",
  slug: "trail-map",
  title: "Trail map",
  summary: "Walks that warn you before you set out.",
  state: "active",
  rank: 1,
  repos: [],
  plan: null,
  latest_update: null,
  latest_update_at: null,
  updated_at: "2026-12-28T12:00:00Z",
  headline: "",
  progress: { ...none, total: 0 },
  bar: none,
  steps_done: 0,
  steps_total: 1,
  current: { id: "w1", title: "Paint the waymarks", status: "next" },
  workstreams: [
    {
      id: "w1",
      title: "Paint the waymarks",
      summary: "",
      position: 1,
      state: "open",
      status: "next",
      depends_on: [],
      progress: { ...none, total: 0 },
      bar: none,
      cards: [],
    },
  ],
};

export const backlogItem = (id: string): BacklogItem => ({
  id,
  type: "planned",
  status: "shortlisted",
  title: `Sheet for ${id}`,
  summary: "",
  why: "",
  repos: [],
  effort: null,
  impact: null,
  sources: [],
  source: "user",
  note: null,
  job_id: null,
  job_status: null,
  job_meta: null,
  rank: null,
  created_at: "2026-12-01T12:00:00Z",
  updated_at: "2026-12-01T12:00:00Z",
  decided_at: null,
});

export type Body = Awaited<ReturnType<typeof getProjectMap>>;
export type MapList = NonNullable<Body["map"]>;
export type Part = MapList["parts"][number];
export type Step = Body["road"]["steps"][number];
export type Card = Body["cards"][number];
export type Past = Body["past"][number];

export const PICTURE = "attachments/2026-12/abcdefgh-1.webp";

export const WHAT = {
  walker: "Who you are on a walk",
  trail: "Everything on it",
  place: "Where things are",
  signs: "What is posted along the way",
  weather: "Rain, wind and light",
  atlas: "Maps from other groups",
  base: "Saves and checks",
} as const;

export const part = (id: string, name: string, what: string, over: Partial<Part> = {}): Part => ({ id, name, what, ...over });

export const listOf = (parts: Part[], links: string[] = []): MapList => ({ road: "trail-map-next", parts, links });

export const step = (n: number, id: string, title: string, over: Partial<Step> = {}): Step => ({
  id,
  n,
  title,
  sub: "",
  note: "",
  status: "planned",
  needs: null,
  later: false,
  waits_for: [],
  parts: [],
  cards: [],
  done: 0,
  total: 0,
  ...over,
});

export const card = (ref: string, title: string, over: Partial<Card> = {}): Card => ({
  id: `item:${ref}`,
  title,
  stage: "next",
  status: "next",
  done_at: null,
  part: null,
  step: null,
  ...over,
});

const finished = (ref: string, title: string, day: string, part: string | null): Card =>
  card(ref, title, { stage: "done", status: "done", done_at: `${day}T12:00:00Z`, part });

const stalled = (ref: string, title: string, over: Partial<Card> = {}): Card =>
  card(ref, title, { stage: "doing", status: "stalled", ...over });

export function body(over: Partial<Body> = {}): Body {
  return {
    slug: "trail-map",
    title: "Trail map",
    summary: "Walks that warn you before you set out.",
    version: 3,
    saved_at: "2026-12-28T12:00:00Z",
    map: null,
    road: { plan: null, steps: [] },
    past: [],
    cards: [],
    problems: [],
    ...over,
  };
}

export function trail(): Body {
  const map = listOf(
    [
      part("walker", "You", WHAT.walker, { at: "left" }),
      part("trail", "A trail", WHAT.trail),
      part("place", "Places", WHAT.place, {
        in: "trail",
        now: ["Places show who is there", "A closed path is drawn closed"],
        picture: { src: PICTURE, caption: "The ford after rain" },
        quote: { text: "The gate is shut.", from: "a test walk" },
      }),
      part("signs", "Signs", WHAT.signs, { in: "trail" }),
      part("weather", "Weather", WHAT.weather, { in: "trail" }),
      part("atlas", "Other maps", WHAT.atlas, { at: "right" }),
      part("base", "Underneath", WHAT.base, { at: "below" }),
    ],
    ["walker > trail", "trail > atlas", "atlas > signs", "walker > place"],
  );
  const steps = [
    step(1, "gate", "Open the gate", {
      status: "in_flight",
      note: "The old hinge sticks.",
      parts: ["place"],
      cards: ["item:aaaa0001", "item:aaaa0009"],
      total: 2,
    }),
    step(2, "stile", "Mend the stile", { status: "needs_me", needs: "your key", parts: ["signs"], cards: ["item:aaaa0013"], total: 1 }),
    step(3, "rain", "Warn about rain", { status: "next", waits_for: ["gate"], parts: ["weather"] }),
    step(4, "night", "Light the night path", {
      status: "needs_me",
      needs: "your pick of lamp",
      later: true,
      waits_for: ["gate", "stile"],
      parts: ["place"],
    }),
    step(5, "share", "Share a walk", { sub: "A link that opens the same walk", parts: ["atlas", "weather"] }),
    step(6, "bridges", "Name the bridges", { waits_for: ["gate", "rain"], parts: ["place"] }),
    step(7, "wells", "Mark the wells", { status: "next", parts: ["place"] }),
    step(8, "stairs", "Count the stairs", { status: "next", parts: ["place"] }),
    step(9, "shade", "Note the shade", { status: "next", parts: ["place"] }),
  ];
  const past: Past[] = [
    { id: "ws-0", title: "Paper sketches", date: null, cards: ["item:aaaa0011"] },
    { id: "ws-1", title: "A first walk", date: "2026-11-02", cards: ["item:aaaa0004"] },
    { id: "ws-2", title: "Names on the ridge", date: "2026-11-18", cards: ["item:aaaa0006"] },
    { id: "ws-3", title: "Somewhere to park", date: "2026-12-04", cards: ["item:aaaa0005"] },
  ];
  const cards = [
    card("aaaa0001", "Draw the gate hinge", { stage: "doing", status: "in_flight", part: "place", step: "gate" }),
    stalled("aaaa0009", "Measure the hinge", { part: "place", step: "gate" }),
    card("aaaa0013", "Cut a new key", { stage: "needs_me", status: "needs_me", part: "signs", step: "stile" }),
    stalled("aaaa0002", "Paint the well covers", { part: "place" }),
    card("aaaa0003", "Add a picnic spot", { part: "place" }),
    finished("aaaa0004", "Survey the ford", "2026-11-02", "place"),
    finished("aaaa0005", "Pin the car park", "2026-12-04", "place"),
    finished("aaaa0006", "Fix the sign arrows", "2026-11-18", "signs"),
    finished("aaaa0011", "Buy a compass", "2026-10-30", null),
    card("aaaa0007", "Sketch a tide table"),
    stalled("aaaa0008", "Tidy the legend"),
  ];
  return body({ map, road: { plan: "trail-map-next", steps }, past, cards });
}

export type Moved = NonNullable<Body["moved"]>;

export const SINCE = new Date("2026-12-29T14:10:00").toISOString();

export const moved = (over: Partial<Moved> = {}): Moved => ({ since: SINCE, cards: [], steps: [], parts: [], opened: [], ...over });

export function stirred(over: Partial<Moved> = {}): Body {
  const data = trail();
  data.cards = data.cards.map((c): Card => {
    if (c.id === "item:aaaa0004") return { ...c, done_at: new Date("2026-12-29T16:00:00").toISOString() };
    if (c.id === "item:aaaa0007") return { ...c, stage: "doing", status: "in_flight" };
    return c;
  });
  data.moved = moved({
    cards: ["item:aaaa0004", "item:aaaa0007", "item:aaaa0011", "item:aaaa0013"],
    steps: ["ws-3", "gate"],
    parts: ["atlas"],
    ...over,
  });
  return data;
}

export function changed(changes: Record<string, Partial<Step>>): Body {
  const data = trail();
  data.road.steps = data.road.steps.map((s) => ({ ...s, ...changes[s.id] }));
  return data;
}

export function without(...gone: string[]): Body {
  const data = trail();
  data.road.steps = data.road.steps
    .filter((s) => !gone.includes(s.id))
    .map((s, i) => ({ ...s, n: i + 1, waits_for: s.waits_for.filter((id) => !gone.includes(id)) }));
  data.cards = data.cards.map((c) => (c.step && gone.includes(c.step) ? { ...c, step: null } : c));
  return data;
}

export function withoutPart(id: string): Body {
  const data = trail();
  const map = data.map!;
  data.map = { ...map, parts: map.parts.filter((p) => p.id !== id), links: map.links.filter((l) => !l.split(" > ").includes(id)) };
  data.road.steps = data.road.steps.map((s) => ({ ...s, parts: s.parts.filter((p) => p !== id) }));
  data.cards = data.cards.map((c) => (c.part === id ? { ...c, part: null } : c));
  return data;
}

export function unmapped(): Body {
  const full = trail();
  return {
    ...full,
    map: null,
    road: { plan: null, steps: full.road.steps.map((s) => ({ ...s, parts: [] })) },
    cards: full.cards.map((c) => ({ ...c, part: null })),
  };
}
