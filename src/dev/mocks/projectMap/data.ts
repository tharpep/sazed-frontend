import type { MapCard, MapCardStatus, MapPart, PastEntry, ProjectMap, RoadStep } from "@/api/projectMap";

export const DATA_SETS = ["real", "worst", "empty", "error", "loading"] as const;
export type DataSet = (typeof DATA_SETS)[number];

export const PICTURE_PATH = "attachments/2026-12/walkmock-1.webp";

const daysAgo = (days: number) => new Date(Date.now() - days * 86_400_000).toISOString();

export const PICTURE_SVG = `<svg xmlns="http://www.w3.org/2000/svg" width="390" height="720" viewBox="0 0 390 720"><rect width="390" height="720" fill="#e8e2d2"/><path d="M0 560C90 470 150 600 240 500S350 420 390 440V720H0Z" fill="#b9cdb0"/><path d="M40 680C90 520 250 520 210 380S120 260 260 180S330 90 320 30" fill="none" stroke="#2f6f4f" stroke-width="10" stroke-dasharray="22 14" stroke-linecap="round"/><g fill="#fff" stroke="#3a342c" stroke-width="5"><circle cx="40" cy="680" r="16"/><circle cx="210" cy="380" r="16"/><circle cx="320" cy="30" r="16"/></g><g font-family="sans-serif" font-size="26" fill="#3a342c"><text x="70" y="690">Car park</text><text x="236" y="390">Old ford</text><text x="180" y="40">Summit</text></g></svg>`;

const part = (id: string, name: string, what: string, over: Partial<MapPart> = {}): MapPart => ({ id, name, what, ...over });

const step = (n: number, id: string, title: string, parts: string[], over: Partial<RoadStep> = {}): RoadStep => ({
  id,
  n,
  title,
  sub: "",
  note: "",
  status: "next",
  needs: null,
  later: false,
  waits_for: [],
  parts,
  cards: [`item:${id}`],
  done: 0,
  total: 1,
  ...over,
});

function card(id: string, title: string, status: MapCardStatus, partId: string | null, over: Partial<MapCard> = {}): MapCard {
  const stage = status === "done" ? "done" : status === "needs_me" ? "needs_me" : status === "next" ? "next" : "doing";
  return { id: `item:${id}`, title, stage, status, done_at: null, part: partId, step: null, ...over };
}

const DONE_TITLES = [
  "Draw the trail line",
  "Keep the last walk",
  "Name the car parks",
  "Show the climb ahead",
  "Read a park feed",
  "Warn about low light",
  "Count the stiles",
  "Save a waypoint",
  "Fix the north arrow",
  "Mark drinking water",
];

function filler(counts: Record<string, [number, number, number?]>): MapCard[] {
  let at = 0;
  return Object.entries(counts).flatMap(([partId, [done, open, stalled = 0]]) => [
    ...Array.from({ length: done }, () => {
      const i = at++;
      return card(`d${i}`, `${DONE_TITLES[i % DONE_TITLES.length]}${i >= DONE_TITLES.length ? `, pass ${Math.floor(i / DONE_TITLES.length) + 1}` : ""}`, "done", partId, {
        done_at: daysAgo(1 + (i % 40)),
      });
    }),
    ...Array.from({ length: open }, () => card(`o${at}`, `Loose end ${at++} on the ${partId}`, "next", partId)),
    ...Array.from({ length: stalled }, () => card(`s${at}`, `Half-done job ${at++} on the ${partId}`, "stalled", partId)),
  ]);
}

const MILESTONES = [
  "A first walk on paper",
  "The line follows you",
  "Walks are kept",
  "Ranger notes come in",
  "Maps without signal",
  "A watch face",
  "Weather on the way",
  "Places with names",
  "Others can leave notes",
  "One log book",
  "Turns you can hear",
  "Nothing lost on a flat battery",
  "Clear warnings",
];

function milestones(cards: MapCard[], titles: string[]): PastEntry[] {
  const done = cards.filter((c) => c.status === "done");
  return titles.map((title, i) => ({
    id: `m${i}`,
    title,
    date: daysAgo((titles.length - i) * 3).slice(0, 10),
    cards: done.filter((_, j) => j % titles.length === i).map((c) => c.id),
  }));
}

function real(): ProjectMap {
  const parts: MapPart[] = [
    part("you", "You", "Who you are on a walk", {
      at: "left",
      now: ["One walker on each phone", "Your pace is learned from your own walks"],
    }),
    part("app", "The phone app", "What you hold while walking", {
      at: "left",
      now: ["The next turn is shown large", "It keeps working with the screen off", "A wrong turn buzzes once"],
    }),
    part("world", "A trail", "Everything along the way"),
    part("place", "Paths and places", "Where you can go, what is there", {
      in: "world",
      now: ["Places show their height and water", "A closed path is drawn closed", "Your own pins stay private"],
      picture: { src: PICTURE_PATH, caption: "A test walk to the old ford" },
      quote: { text: "The ford was over my boots, and the other way round added twenty minutes.", from: "A test walk" },
    }),
    part("others", "Other walkers", "Meeting, sharing, leaving notes", { in: "world", now: ["Notes pinned to a spot"] }),
    part("offline", "Without signal", "Maps that work in a valley", { in: "world" }),
    part("walk", "One walk", "A single outing, from the inside", { in: "world" }),
    part("route", "Route", "The line you follow", { in: "walk" }),
    part("pace", "Pace", "How fast, how tired", { in: "walk" }),
    part("weather", "Weather", "Rain, wind and light", { in: "walk" }),
    part("logbook", "Log book", "What you saw, kept", { in: "walk" }),
    part("watch", "Your watch", "A glance at the next turn", { at: "right" }),
    part("rangers", "Ranger reports", "Closures from the park", { at: "right" }),
    part("proof", "Is it right?", "Test walks and reader checks", { at: "below" }),
    part("base", "Underneath", "Saves, sync and speed", { at: "below" }),
  ];
  const steps: RoadStep[] = [
    step(1, "g1", "Reroute keeps your pins", ["app"], { status: "in_flight", sub: "A new line never drops what you marked." }),
    step(2, "g2", "Sketch the group map", ["app"], { sub: "Two drawings, and you pick one before it is built." }),
    step(3, "g3", "Field test on the ridge", ["proof"], {
      status: "needs_me",
      needs: "a dry weekend",
      note: "Does the turn warning come early enough on a steep path? Never tried yet.",
    }),
    step(4, "g4", "Updates never lose a walk", ["base"], { sub: "Comes before any change to how walks are stored." }),
    step(5, "g5", "Group walks, one by one", ["app"], { status: "planned", waits_for: ["g1", "g2"] }),
    step(6, "g6", "Turns without a list", ["proof"], { status: "planned" }),
    step(7, "g7", "Notes for the next walker", ["others"], { sub: "Left at a spot, read when someone passes it." }),
    step(8, "g8", "Prompts only when they matter", ["app"], { status: "planned" }),
    step(9, "g9", "Three real park feeds", ["proof"], { status: "planned" }),
    step(10, "g10", "Share a waypoint", ["place"], { status: "planned", waits_for: ["g7"] }),
    step(11, "g11", "Hidden springs", ["route"], { status: "planned" }),
    step(12, "g12", "A blind week of walks", ["proof"], { status: "planned", waits_for: ["g10"] }),
    step(13, "g13", "Live closures", ["rangers"], { status: "planned" }),
    step(14, "g14", "The 3D valley", ["watch"], { status: "needs_me", needs: "your say, later", later: true, waits_for: ["g12"] }),
  ];
  const stepCards = steps.map((s) =>
    card(s.id, s.title, s.status === "in_flight" ? "in_flight" : s.id === "g3" ? "needs_me" : "next", s.parts[0], { step: s.id })
  );
  const done = filler({
    you: [2, 0],
    app: [21, 7, 1],
    place: [17, 3],
    others: [12, 5],
    offline: [20, 1],
    walk: [2, 0],
    route: [19, 4],
    pace: [6, 2],
    weather: [10, 0],
    logbook: [20, 1],
    watch: [5, 2],
    rangers: [0, 1],
    proof: [7, 3, 2],
    base: [18, 8],
  });
  const loose = [card("l1", "The compass spins near the mast", "next", null), card("l2", "Tidy the legend", "stalled", null)];
  const cards = [...stepCards, ...done, ...loose];
  return {
    slug: "fernway",
    title: "Fernway",
    summary: "Walks that warn you before you set out.",
    version: 7,
    saved_at: daysAgo(1),
    map: { road: "fernway-next", parts, links: ["you > app", "app > walk", "world > watch", "world > rangers"] },
    road: { plan: "fernway-next", steps },
    past: milestones(done, MILESTONES),
    cards,
    problems: [],
  };
}

function worst(): ProjectMap {
  const names = [
    "Walkers who go out alone at night",
    "The phone app and its lock screen face",
    "Everything that sits along a long trail",
    "Paths, bridges, stiles and river fords",
    "Other walkers and the notes they leave",
    "Maps that still work with no signal",
    "One single outing seen from the inside",
    "The line you are meant to be following",
    "Pace, rest stops and how tired you get",
    "Weather, daylight and ground conditions",
    "Photographs, log books and what you saw",
    "Emergencycontactsandrescuebeacons",
    "Your watch and the buzz on your wrist",
    "Ranger reports and seasonal closures",
    "Shuttle buses and where to park the car",
    "Huts, campsites and drinking water taps",
    "Checks that the directions are right",
    "Saving, syncing and staying quick",
    "Accessibility and large print walking",
    "Languages and local place name spelling",
    "Subscriptions, receipts and refunds",
    "Privacy, location history and deletion",
    "Importing tracks from other map tools",
    "Printing a walk to carry on paper",
    "Helping a school group stay together",
  ];
  const what = "A long line about what this part is for, written by an agent that likes detail";
  const parts: MapPart[] = names.map((name, i) => {
    const id = `p${i}`;
    if (i === 0 || i === 1 || i === 14) return part(id, name, what, { at: "left" });
    if (i === 3 || i === 4 || i === 5 || i === 6 || i === 15) return part(id, name, what, { in: "p2" });
    if (i >= 7 && i <= 11) return part(id, name, what, { in: "p6" });
    if (i === 12 || i === 13) return part(id, name, what, { at: "right" });
    if (i === 2) return part(id, name, what);
    if (i === 18 || i === 19 || i === 20) return part(id, name, what);
    return part(id, name, what, { at: "below" });
  });
  parts[3] = {
    ...parts[3],
    now: Array.from({ length: 4 }, (_, i) => `Line ${i + 1}: places show their height, their water, who was there last and what to watch for`),
    picture: { src: PICTURE_PATH, caption: "A long caption about the test walk to the old ford, taken after three days of heavy rain" },
    quote: {
      text: "The ford was over my boots, and the other way round added twenty minutes that I did not have before dark, so I turned back at the second stile and waited for the others there.",
      from: "A test walk in the wettest week of the year",
    },
  };
  const lanes = [
    "Finding the way when the path splits",
    "Keeping people safe after dark and in fog",
    "Sharing walks with friends and strangers",
    "Working far from any signal or power",
    "Telling whether the directions are right",
    "The watch, the lock screen and the voice",
    "Money, accounts and the legal small print",
    "Everything that can wait until the summer",
  ];
  const steps: RoadStep[] = lanes.map((title, i) =>
    step(i + 1, `lane${i}`, title, [[1, 7], [9, 11], [4], [5, 8], [16], [12, 1], [20, 21], [22, 23, 24]][i].map((n) => `p${n}`), {
      status: i === 0 ? "needs_me" : i === 1 ? "in_flight" : i === 3 ? "blocked" : i === 4 ? "needs_me" : "next",
      needs: i === 0 ? "a new signing key for the app store" : i === 4 ? "a dry weekend on the ridge" : null,
      cards: Array.from({ length: 9 }, (_, j) => `item:w${i}-${j}`),
      done: i * 3,
      total: 40 + i,
    })
  );
  const stepCards = steps.flatMap((s, i) =>
    Array.from({ length: 9 }, (_, j) =>
      card(`w${i}-${j}`, `${s.title}: card ${j + 1}, with a title long enough to wrap twice on a phone`, j === 0 ? (s.status === "needs_me" ? "needs_me" : "in_flight") : "next", s.parts[j % s.parts.length], {
        step: s.id,
      })
    )
  );
  const done = filler(Object.fromEntries(parts.map((p, i) => [p.id, [i === 21 ? 0 : (i * 7) % 48, i % 9, i % 4]])));
  const cards = [...stepCards, ...done];
  return {
    slug: "fernway",
    title: "Fernway, the walking companion for long trails and short evenings",
    summary: "Walks that warn you before you set out, keep working without signal, and remember what you saw on the way home.",
    version: 112,
    saved_at: daysAgo(34),
    map: {
      road: "fernway-next",
      parts,
      links: ["p0 > p1", "p1 > p6", "p2 > p12", "p2 > p13", "p14 > p2", "p12 > p13", "p18 > p2", "p7 > p9", "p3 > p5"],
    },
    road: { plan: "fernway-next", steps },
    past: milestones(done, Array.from({ length: 31 }, (_, i) => `${MILESTONES[i % MILESTONES.length]}, round ${Math.floor(i / MILESTONES.length) + 1}`)),
    cards,
    problems: ['card 1234abcd names part "gone", which the map does not have'],
  };
}

const empty = (): ProjectMap => ({
  slug: "fernway",
  title: "Fernway",
  summary: "Walks that warn you before you set out.",
  version: 0,
  saved_at: null,
  map: null,
  road: { plan: null, steps: [] },
  past: [],
  cards: [],
  problems: [],
});

export function projectMap(set: DataSet): ProjectMap {
  return set === "worst" ? worst() : set === "empty" ? empty() : real();
}
