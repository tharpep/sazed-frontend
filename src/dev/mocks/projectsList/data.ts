import type { HalfLine, LandedLine, LineGroup, NextLine, Project, ProjectLines, WorkstreamStatus } from "@/api/projects";

export const DATA_SETS = ["real", "worst", "empty", "error", "loading"] as const;
export type DataSet = (typeof DATA_SETS)[number];

const DAY_MS = 86_400_000;
const moment = (ago: number) => new Date(Date.now() - ago * DAY_MS).toISOString();
const day = (ago: number) => moment(ago).slice(0, 10);

const STEP: Record<string, WorkstreamStatus> = {
  d: "done",
  y: "needs_me",
  f: "in_flight",
  n: "next",
  p: "planned",
  x: "dropped",
};

let cards = 0;
const card = () => `item:card-${++cards}`;

const landed = (text: string, count: number, ago: number): LandedLine => ({
  text,
  card_id: card(),
  count,
  from: day(ago + 6),
  to: day(ago),
});

const stepLanded = (text: string): LandedLine => ({ text, card_id: null, count: 0, from: null, to: null });

const half = (text: string, count: number, moving: number, state: HalfLine["state"], ago: number | null): HalfLine => ({
  text,
  card_id: card(),
  count,
  moving,
  state,
  since: ago === null ? null : day(ago),
});

const next = (act: NextLine["act"], text: string, ago: number | null = null, over: Partial<NextLine> = {}): NextLine => ({
  text,
  act,
  card_id: card(),
  workstream_id: null,
  since: ago === null ? null : day(ago),
  ...over,
});

const NO_CARD = { card_id: null };

const lines = (group: LineGroup, l: LandedLine | null, h: HalfLine | null, n: NextLine): ProjectLines => ({
  group,
  landed: l,
  half: h,
  next: n,
});

function project(slug: string, title: string, rank: number | null, steps: string, three?: ProjectLines, over: Partial<Project> = {}): Project {
  const none = { done: 0, in_flight: 0, needs_me: 0, next: 0 };
  const workstreams = [...steps].map((c, i) => ({
    id: `${slug}-s${i + 1}`,
    title: `Step ${i + 1} of ${title}`,
    summary: "",
    position: i + 1,
    state: c === "d" ? ("done" as const) : c === "x" ? ("dropped" as const) : ("open" as const),
    status: STEP[c],
    depends_on: [],
    progress: { ...none, total: 0 },
    bar: none,
    cards: [],
  }));
  return {
    id: `p-${slug}`,
    slug,
    title,
    summary: "A made-up project for this mock.",
    state: "active",
    rank,
    repos: [],
    plan: null,
    latest_update: null,
    latest_update_at: null,
    updated_at: moment(1),
    headline: "",
    progress: { ...none, total: 0 },
    bar: none,
    steps_done: workstreams.filter((w) => w.status === "done").length,
    steps_total: workstreams.length,
    current: null,
    workstreams,
    tier: "active",
    last_activity_at: moment(1),
    lines: three,
    ...over,
  };
}

const parked = (ago: number): Partial<Project> => ({ tier: "parked", last_activity_at: moment(ago) });

function real(): Project[] {
  return [
    project("kitchen-garden", "Kitchen garden", 1, "ddddyn", lines("you", landed("The beds drain after heavy rain", 7, 2), half("Seedlings hardened off on the porch", 2, 0, "yours", 3), next("merge", "Water the beds on a timer", 4))),
    project("orchard", "Community orchard", 2, "ddynnn", lines("you", null, null, next("answer", "Which apple stock goes by the fence", 5))),
    project("mooring", "Harbor mooring", 3, "dfnnn", lines("you", landed("New lines and fenders fitted", 3, 1), half("Winter cover sewn and fitted", 1, 1, "moving", 1), next("hand", "4 things only you can do"))),
    project("skiff", "Skiff rebuild", 4, "ddddfnnn", lines("moving", landed("The hull holds water out overnight", 14, 0), half("Oarlocks seated in new blocks", 3, 2, "moving", 1), next("plan", "A second coat on the transom"))),
    project("greenhouse", "Greenhouse", 5, "ddfnnfpp", lines("moving", landed("Vents open by themselves when warm", 21, 1), half("Gutter feeds the water butt", 4, 4, "moving", 0), next("ask", "Frost heater for January"))),
    project("seed-library", "Seed library", 6, "dddfn", lines("moving", landed("Every packet has a year on it", 61, 1), half("Swap list for spring", 6, 1, "moving", 0), next("wait", "It is moving", null, NO_CARD))),
    project("canoe", "Canoe trip", 7, "dnf", lines("stopped", landed("Route walked at low water", 2, 12), half("Dry bags patched and tested", 1, 0, "stopped", 6), next("fix", "Tide table printed for the week", 6))),
    project("compost", "Compost bays", 8, "ddnn", lines("stopped", stepLanded("Three bays built from pallets"), half("Lids that keep the foxes out", 2, 0, "stopped", null), next("resume", "Lids that keep the foxes out"))),
    project("jetty", "Jetty repairs", 9, "dddn", lines("stopped", landed("Rotten planks lifted and counted", 1, 9), half("Ladder bolted to the end post", 1, 0, "stopped", 8), next("close", "Cleats moved inboard", null, { card_id: "job:mock-job-1" }))),
    project("allotment", "Allotment shed", 10, "ddnnnnnn", lines("open", landed("Roof no longer drips on the tools", 5, 1), null, next("start", "A rack for the long handles"))),
    project("pond", "Wildlife pond", 11, "dnnn", lines("open", landed("Liner laid and filled", 2, 21), null, next("split", "Planting the margins", null, { ...NO_CARD, workstream_id: "pond-s2" }))),
    project("sail-loft", "Sail loft", 12, "", lines("open", null, null, next("split", "No steps yet", null, NO_CARD))),
    project("hedgerow", "Hedgerow", 13, "dnn", lines("open", landed("Gaps planted with hawthorn", 22, 1), null, next("close_step", "Winter pruning", null, { ...NO_CARD, workstream_id: "hedgerow-s2" }))),
    project("chandlery", "Chandlery stock", 14, "dnnn", lines("open", landed("Shelves labelled by size", 6, 6), null, next("unpark", "3 parked cards", null, NO_CARD))),
    project("lawn", "Wildflower lawn", 15, "ddd", lines("open", landed("Yellow rattle has taken", 4, 2), null, next("finish", "Nothing left", null, NO_CARD))),
    project("buoys", "Swim buoys", null, "dn", lines("open", landed("Anchors weighed and marked", 1, 30), null, next("inspect", "Look over the chains in spring"))),
    project("nursery", "Plant nursery", 16, "dynn", lines("rest", landed("Cuttings rooted in trays", 3, 40), null, next("merge", "A price list for the stall", 7)), parked(30)),
    project("figurehead", "Figurehead carving", 17, "nnn", lines("rest", null, null, next("ask", "Choose the timber")), parked(10)),
    project("apiary", "Apiary", 18, "ddn", lines("rest", landed("Two hives moved to the south wall", 8, 60), half("Fence against the wind", 1, 0, "stopped", 50), next("resume", "Fence against the wind", 50)), { ...parked(50), state: "paused" }),
    project("bog-garden", "Bog garden", 19, "n", lines("rest", null, null, next("plan", "Where the overflow goes")), parked(90)),
    project("old-dinghy", "Old dinghy", 20, "dd", lines("open", landed("Sold at the spring sale", 1, 90), null, next("finish", "Nothing left", null, NO_CARD)), { state: "done" }),
    project("hot-bed", "Hot bed", 21, "n", lines("open", null, null, next("ask", "Manure supply")), { state: "dropped" }),
  ];
}

const LONG_NAME = "The walled kitchen garden behind the old boathouse, its cold frames and the espaliered pears";
const UNBROKEN = "Pneumonoultramicroscopicsilicovolcanoconiosisofthebilgepumpstrainer";
const LONG_TEXT =
  "Every raised bed drains within an hour of a heavy autumn downpour without washing the mulch into the path";

function worst(): Project[] {
  const many = Array.from({ length: 24 }, (_, i) =>
    project(`plot-${i}`, `Allotment plot ${i + 1}`, 10 + i, "ddnnn", lines("open", landed("Weeds cleared to the far fence", 3, i), null, next(i % 2 ? "ask" : "plan", "Sow the green manure"))),
  );
  const sixty = "Every raised bed drains within an hour of heavy autumn rain.";
  return [
    project("sixty", "Short names at their longest", 0, "ddyn", lines("you", landed(sixty, 61, 1), half(sixty, 6, 2, "moving", 1), next("merge", sixty, 2))),
    project("long", LONG_NAME, 1, "dddddddddddddddddddddddddddddyyffnnnnxxpp", lines("you", landed(LONG_TEXT, 1248, 400), half(LONG_TEXT, 88, 41, "moving", 1), next("merge", LONG_TEXT, 380))),
    project("unbroken", UNBROKEN, 2, "yf", lines("you", { ...stepLanded(UNBROKEN) }, half(UNBROKEN, 1, 0, "yours", null), next("answer", UNBROKEN))),
    project("no-date", "Mast and rigging", 3, "n", lines("you", null, null, next("merge", "Splice the new halyard"))),
    project("moving", "Irrigation", 4, "ff", lines("moving", null, half("Drip line along the tomatoes", 2, 1, "moving", null), next("wait", "It is moving", null, NO_CARD))),
    project("stopped", "Slipway", 5, "dn", lines("stopped", landed("Rail greased", 1, 200), half("Winch mounted on the frame", 120, 0, "stopped", 200), next("fix", "Winch mounted on the frame"))),
    project("older-sazed", "Project from an older Sazed, with no three lines at all", 6, "dfynn"),
    project("new-act", "Lock gates", null, "n", lines("open", null, null, next("negotiate_with_the_harbour_master", "Agree a date for the lock to be drained"))),
    ...many,
    project("rest-you", LONG_NAME.replace("kitchen", "flower"), 40, "yn", lines("rest", landed(LONG_TEXT, 2, 100), half(LONG_TEXT, 3, 0, "yours", 90), next("hand", "12 things only you can do")), parked(5)),
    project("rest-old", "Older Sazed, parked", 41, "n", undefined, parked(100)),
  ];
}

export function mockProjects(set: DataSet): Project[] {
  cards = 0;
  if (set === "empty") return [];
  return set === "worst" ? worst() : real();
}
