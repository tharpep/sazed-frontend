import type { Comment, CommentState, Place } from "@/api/comments";
import type { MapCard } from "@/api/projectMap";

export const SAY_SETS = ["none", "one", "many", "long", "failed"] as const;
export type SaySet = (typeof SAY_SETS)[number];

const minutesAgo = (minutes: number) => new Date(Date.now() - minutes * 60_000).toISOString();

const box = (id: string, name: string): Place => ({ kind: "part", id, name });
const PROJECT: Place = { kind: "project", id: "fernway", name: "Fernway" };

export const said = (id: string, on: Place, minutes: number, state: CommentState, text: string, over: Partial<Comment> = {}): Comment => ({
  id,
  project: "fernway",
  on,
  text,
  reader: state === "kept" ? "claude" : "sazed",
  state,
  answer: null,
  choices: null,
  picked: null,
  changes: [],
  press: null,
  by: null,
  undone: false,
  closed: false,
  at: minutesAgo(minutes),
  updated_at: minutesAgo(minutes),
  ...over,
});

export const newCard = (id: string, title: string, part: string | null): MapCard => ({
  id: `item:${id}`,
  title,
  stage: "next",
  status: "next",
  done_at: null,
  part,
  step: null,
});

const filed = (card: MapCard) => ({ kind: "card" as const, card: { id: card.id, title: card.title, part: card.part } });

const rangers = (): Comment =>
  said("rangers", box("rangers", "Ranger reports"), 12, "done", "This reads as if it works. It doesn't yet.", {
    answer: "You're right, nothing in this box is finished. It says so now.",
    changes: [{ kind: "words", part: "rangers", field: "what", from: "Closures from the park", to: "Closures from the park, not working yet" }],
  });

const many = (): Comment[] => [
  said("sent", box("app", "The phone app"), 0, "sent", "The lock screen should show the next turn too."),
  said("reading", box("route", "Route"), 1, "reading", "Is this the line I drew, or the one it worked out?"),
  said("working", { kind: "step", id: "g2", name: "Sketch the group map" }, 2, "working", "Put the two drawings on this step when they're ready."),
  said("asks", box("weather", "Weather"), 25, "asks", "Show when it gets dark.", {
    answer: "Should that be part of Weather, or a box of its own?",
    choices: ["Part of Weather", "A box of its own"],
  }),
  rangers(),
  said("project", PROJECT, 95, "done", "Which of these could my sister use today?", {
    answer: "The phone app, Weather and Log book. Other walkers needs a second person with it before it does anything.",
  }),
  said("kept", { kind: "step", id: "g5", name: "Group walks, one by one" }, 190, "kept", "Start with two people, not a whole group."),
  said("taken", box("offline", "Offline maps"), 200, "reading", "Check which tiles are missing on the north side.", {
    reader: "claude",
    by: "the laptop session",
  }),
  said("failed", box("place", "Paths and places"), 240, "failed", "The car park cards belong here.", {
    answer: "The board didn't answer, so no card moved.",
  }),
  said("press", { kind: "step", id: "g3", name: "Field test on the ridge" }, 300, "done", "Approve this one.", {
    answer: "A comment can't approve anything. Open the card and press Approve there.",
    press: "item:g3",
  }),
  said("moved", box("pace", "Pace"), 1500, "done", "Speed belongs with the walk itself.", {
    answer: "It sits there now.",
    changes: [{ kind: "moved", part: "pace", name: "Pace", from: null, fromName: null, at: null, to: "walk", toName: "A walk" }],
  }),
  said("renamed", box("logbook", "Photo album"), 2900, "done", "Does it keep the photos if I lose the phone?", {
    answer: "Yes, once the phone has been online after the walk.",
  }),
  said("past", { kind: "past", id: "m12", name: "Clear warnings" }, 3000, "done", "The bridge warning still came too late last week.", {
    answer: "I filed it as a card on Is it right?, so it gets tried on the next test walk.",
    changes: [filed(newCard("said-1", "Warn earlier before a bridge", "proof"))],
  }),
  said("gone", box("mind", "Mind"), 4400, "done", "What was this box meant to hold?", {
    answer: "What the app remembers about you. That moved into You, and the box went away.",
  }),
  said("closed-1", box("weather", "Weather"), 5800, "done", "Wind matters more than rain up there.", {
    answer: "Wind is named in this box's line now.",
    closed: true,
  }),
  said("closed-2", PROJECT, 7300, "done", "The map is easier to read than the list.", { answer: "Good. Nothing to change.", closed: true }),
];

const LONG_TEXT =
  "On the walk from the car park at Llanfairpwllgwyngyllgogerychwyrndrobwllllantysiliogogogoch to the second stile, it told me about the ford only once I was standing in it. I want to hear about a ford at least ten minutes before, and again when the path to go round it splits off, because after that there is no way round.";

const LONG_ANSWER =
  "Two things decide when it speaks: how far the ford is, and whether there is still a way round. It only looked at the first. I filed a card that adds the second, with your walk as the example to test it on, and changed nothing else.";

const LONG_BOX = box("p3", "Paths, bridges, stiles and river fords");

const long = (): Comment[] => [
  said("l0", LONG_BOX, 3, "asks", LONG_TEXT, {
    answer: "Which fords do you mean: only those marked on the map, or also the ones other walkers have reported after heavy rain?",
    choices: ["Only the ones on the map", "Also the ones other walkers reported"],
  }),
  ...Array.from({ length: 11 }, (_, i) =>
    i % 4 === 2
      ? said(`l${i + 1}`, LONG_BOX, 40 * (i + 1), "failed", `Remark ${i + 2}. ${LONG_TEXT}`, {
          answer: "The board didn't answer after three tries, so no card was filed and nothing on the map changed.",
        })
      : said(`l${i + 1}`, LONG_BOX, 40 * (i + 1), i % 4 === 1 ? "kept" : "done", `Remark ${i + 2}. ${LONG_TEXT}`, {
          ...(i % 4 === 1 ? {} : { answer: LONG_ANSWER }),
          ...(i === 0 ? { changes: [filed(newCard("said-long", "Warn about a ford while there is still a way round it, with the walk from the long car park as the test", "p3"))] } : {}),
        })
  ),
  said("lw", box("p11", "Emergencycontactsandrescuebeacons"), 700, "kept", "Emergencycontactsandrescuebeacons is one word too many."),
  said("lg", box("gone", "Photographs, sketches, pressed flowers and whatever else you picked up"), 900, "done", LONG_TEXT, { answer: LONG_ANSWER }),
];

export function seeds(set: SaySet): Comment[] {
  if (set === "many") return many();
  if (set === "long") return long();
  return set === "one" ? [rangers()] : [];
}
