import type { MapCard, Moved, ProjectMap } from "@/api/projectMap";

import { projectMap } from "./data";
import type { Visit } from "./ProjectMapMock";

export const MOVED_SETS = ["many", "one", "none", "first", "long"] as const;
export type MovedSet = (typeof MOVED_SETS)[number];

const MOCK_AWAY_MS = 15_000;

const HOUR = 3_600_000;

function evening(daysBack: number): number {
  const at = new Date();
  at.setDate(at.getDate() - daysBack);
  at.setHours(21, 10, 0, 0);
  return at.getTime();
}

type Told = [title: string, decided?: string, turnedDown?: string];

const FINISHED: Record<string, Told[]> = {
  app: [
    ["Buzz once on a wrong turn", "One long buzz, and the arrow turns with you.", "A voice saying it. It talked over the person you walk with."],
    ["Keep the screen readable in sun"],
    ["Ask before a long detour", "It asks only when the detour adds ten minutes.", "Asking every time."],
    ["Show the next stile early"],
    ["Stop the map jumping on a turn"],
    ["Bigger buttons for gloves"],
  ],
  place: [
    ["Draw flooded fords", "A flooded ford is drawn as a gap in the path.", "A warning sign beside it. It was missed twice."],
    ["Name the bridges"],
    ["Show which gates lock"],
    ["Mark benches"],
    ["Join split paths"],
  ],
  offline: [
    ["Save the valley before you leave", "The whole walk is saved the evening before.", "Saving as you go. The signal ends too soon."],
    ["Shrink the saved maps"],
    ["Say how old a map is"],
  ],
  route: [["Pick the drier way round"], ["Keep the line off roads"], ["Turn back early in fog"]],
  base: [
    ["Keep two copies of a walk", "The second copy stays on the watch.", "A copy on a server. Walks stay private."],
    ["Open in under a second"],
    ["Tidy old test walks"],
  ],
};

const MILESTONE: Told[] = [
  ["One colour for danger", "Red is only for closed and flooded.", "Red for steep climbs too."],
  ["Warnings in ten words"],
];

const ONE: Told = FINISHED.app[0];

const none: Omit<Moved, "since"> = { cards: [], steps: [], parts: [], opened: [] };

function before(map: ProjectMap, since: number): ProjectMap {
  return {
    ...map,
    cards: map.cards.map((c) => (c.done_at ? { ...c, done_at: new Date(Date.parse(c.done_at) - (Date.now() - since)).toISOString() } : c)),
    past: map.past.map((e) => (e.date ? { ...e, date: new Date(Date.parse(e.date) - (Date.now() - since)).toISOString().slice(0, 10) } : e)),
  };
}

const finish = (card: MapCard, [title, decided, turned_down]: Told, at: number): MapCard => ({
  ...card,
  title,
  decided,
  turned_down,
  done_at: new Date(at).toISOString(),
});

function many(since: number): ProjectMap {
  const map = before(projectMap("real"), since);
  const cards: string[] = ["item:g1", "item:g3"];
  const span = Date.now() - since;
  let at = 0;
  const when = () => since + (span * ++at) / 30;
  const tell = (from: MapCard[], told: Told[]) =>
    told.forEach((t, i) => {
      const old = from[i];
      cards.push(old.id);
      map.cards[map.cards.indexOf(old)] = finish(old, t, when());
    });
  for (const [part, told] of Object.entries(FINISHED)) tell(map.cards.filter((c) => c.part === part && c.status === "done"), told);
  const last = map.past[map.past.length - 1];
  tell(map.cards.filter((c) => c.part === "weather" && c.status === "done"), MILESTONE);
  last.cards = cards.slice(-2);
  last.date = map.cards.find((c) => c.id === last.cards[1])!.done_at!.slice(0, 10);
  const huts = map.cards.find((c) => c.title.startsWith("Half-done job") && c.part === "proof")!;
  map.cards[map.cards.indexOf(huts)] = { ...huts, title: "Walk the ridge at dusk", status: "in_flight" };
  cards.push(huts.id);
  const loose = map.cards.find((c) => c.id === "item:l1")!;
  map.cards[map.cards.indexOf(loose)] = { ...loose, status: "in_flight", stage: "doing" };
  cards.push(loose.id);
  map.moved = { ...none, since: new Date(since).toISOString(), cards, steps: [last.id, "g1", "g3"], parts: ["rangers"] };
  return map;
}

function one(since: number): ProjectMap {
  const map = before(projectMap("real"), since);
  const old = map.cards.find((c) => c.part === "app" && c.status === "done")!;
  map.cards[map.cards.indexOf(old)] = finish(old, ONE, since + (Date.now() - since) / 2);
  map.moved = { ...none, since: new Date(since).toISOString(), cards: [old.id] };
  return map;
}

function long(since: number): ProjectMap {
  const map = before(projectMap("worst"), since);
  const cards = map.cards.filter((c, i) => (c.status === "done" ? i % 4 === 0 : ["needs_me", "in_flight"].includes(c.status))).map((c) => c.id);
  map.cards = map.cards.map((c, i) =>
    cards.includes(c.id) && c.status === "done"
      ? finish(
          c,
          i % 8 === 0
            ? [
                `${c.title}, checked again on every kind of path with and without a signal`,
                "The warning is given at the last safe place to turn round, not at the closed gate, because a tired group will climb over a gate they have already walked an hour to reach.",
                "Colouring the whole path red from the car park onwards, a second screen that lists every closure in the valley, and a message the evening before.",
              ]
            : [c.title],
          since + (Date.now() - since) * ((i % 50) / 51)
        )
      : c
  );
  const finished = map.past.slice(-3);
  finished.forEach((e, i) => {
    e.date = new Date(since + (i + 1) * 240 * HOUR).toISOString().slice(0, 10);
  });
  map.moved = {
    ...none,
    since: new Date(since).toISOString(),
    cards,
    steps: [...finished.map((e) => e.id), "lane0", "lane1"],
    parts: ["p23", "p24"],
  };
  return map;
}

function start(set: MovedSet): ProjectMap {
  if (set === "many") return many(evening(2));
  if (set === "one") return one(evening(1));
  if (set === "long") return long(evening(40));
  const map = before(projectMap("real"), evening(1));
  map.moved = set === "first" ? null : { ...none, since: new Date(evening(1)).toISOString() };
  return map;
}

export function createVisit(set: MovedSet): Visit {
  let map = start(set);
  let leftAt = 0;
  return {
    map: () => map,
    look: () => {
      if (leftAt && Date.now() - leftAt > MOCK_AWAY_MS) map = { ...map, moved: { ...none, since: new Date(leftAt).toISOString() } };
      leftAt = 0;
    },
    opened: (ref) => {
      if (map.moved) map = { ...map, moved: { ...map.moved, opened: [...map.moved.opened, ref] } };
    },
    left: () => {
      leftAt ||= Date.now();
    },
  };
}
