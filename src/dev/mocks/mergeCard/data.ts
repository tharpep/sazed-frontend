export const DATA_SETS = [
  "ready",
  "unreviewed",
  "nochecks",
  "secrets",
  "large",
  "changed",
  "conflict",
  "refused",
  "failing",
  "offline",
  "lostmerged",
  "lostunknown",
  "overtaken",
  "deployfailed",
  "long",
] as const;
export type DataSet = (typeof DATA_SETS)[number];

export const PROJECTS = {
  "trail-maps": "Trail maps",
  workshop: "Workshop",
  sky: "Night sky",
  lantern: "Lantern",
  recipes: "Recipe box",
} as const;
export type Slug = keyof typeof PROJECTS;

export interface Change {
  text: string;
  fresh?: boolean;
}

export interface MergeCard {
  id: string;
  slug: Slug;
  part: string | null;
  repo: string;
  number: number;
  name: string;
  hours: number;
  changes: Change[];
  review: { by: string; hours: number; stale?: boolean } | null;
  checks: { passed: number; failed?: string } | null;
  added: number;
  removed: number;
  secrets?: boolean;
  tryIt: string[];
  why: string;
  goesLive: boolean;
  changed?: boolean;
  clash?: boolean;
  clashesAfter?: string;
  outcome?: "refused" | "lostnothing" | "lostmerged" | "lostunknown" | "overtaken" | "deployfailed";
  undoes?: { number: number; wasLive: boolean };
}

const SOUP = "merge-soup";

const base = { review: { by: "Claude Opus", hours: 3 }, checks: { passed: 1 }, goesLive: true } satisfies Partial<MergeCard>;

const soup: MergeCard = {
  ...base,
  id: SOUP,
  slug: "recipes",
  part: "part-0",
  repo: "recipes",
  number: 214,
  name: "The front page shows the soup of the day",
  hours: 13,
  changes: [
    { text: "The front page opens with today's soup and its photo." },
    { text: "A day with no soup shows the newest dish instead." },
    { text: "The old row of six photos is gone." },
  ],
  added: 214,
  removed: 96,
  tryIt: ["Open the front page on the phone.", "Today's soup is at the top. Press it and the recipe opens."],
  why: "The front page opens with six photos that never change, so nobody can tell what is cooking today. Visitors go straight to the search box.",
};

function recipe(number: number, part: string | null, name: string, lines: [number, number], changes: string[], tryIt: string, why: string): MergeCard {
  return {
    ...base,
    id: `merge-recipes-${number}`,
    slug: "recipes",
    part,
    repo: "recipes",
    number,
    name,
    hours: 13 - (number - 214) * 0.2,
    changes: changes.map((text) => ({ text })),
    added: lines[0],
    removed: lines[1],
    tryIt: [tryIt],
    why,
  };
}

const RECIPES: MergeCard[] = [
  soup,
  recipe(215, "part-1", "Dishes sort by season", [38, 28], ["Winter dishes come first in winter.", "The order by name is one press away."], "Open Dishes. Stews are at the top.", "In December the list opens on cold salads."),
  recipe(216, "part-2", "The shopping list groups by aisle", [121, 40], ["Vegetables, dairy and tins each get a heading.", "Things with no aisle come last."], "Add two dishes, then open the shopping list.", "The list follows the recipe, so you walk the shop three times."),
  recipe(217, null, "Recipe cards print two to a sheet", [64, 12], ["Two cards fit on one page.", "The photo stays off the paper."], "Open a recipe and press Print.", "One recipe takes three pages."),
  recipe(218, null, "The about page lists the cooks", [88, 31], ["Each cook has a name and one line."], "Open About.", "Nobody can see who writes the recipes."),
  recipe(219, "part-1", "Photos open full width on the phone", [52, 47], ["Pressing a photo fills the screen.", "Swiping down closes it."], "Press any photo on the phone.", "Photos are too small to see the crust."),
  recipe(220, null, "Old links lead to the new pages", [140, 9], ["Links from before the move open the right dish."], "Open a link saved last year.", "Saved links end on an empty page."),
  recipe(221, "part-1", "Cooking times show in minutes", [43, 43], ["Times read 90 minutes, and never 1.5 hours."], "Open the bread recipe.", "Half hours are easy to misread."),
  recipe(222, "part-1", "The search box finds ingredients", [302, 77], ["Typing leek finds every dish with leeks.", "Dish names still come first."], "Search for leek.", "Search only knows the names of dishes."),
  {
    ...recipe(223, "part-0", "Empty shelves are gone from the menu", [57, 488], ["Shelves with no dishes no longer show."], "Open the menu.", "Four shelves lead to nothing."),
    clashesAfter: SOUP,
  },
  recipe(224, null, "Dark colours are easier to read", [71, 66], ["Text on dark pages is lighter."], "Turn on the dark theme.", "Grey on black is hard to read at night."),
  recipe(225, "part-1", "Each dish names who it came from", [488, 709], ["A line under the title names the person.", "Dishes with no name say nothing."], "Open the bread recipe.", "The family wants to know whose recipe it is."),
];

const ridge: MergeCard = {
  ...base,
  id: "merge-ridge",
  slug: "trail-maps",
  part: "part-0",
  repo: "trail-maps",
  number: 61,
  name: "The ridge walk shows its height",
  hours: 11,
  changes: [{ text: "A small height line sits under the ridge walk." }, { text: "The steepest part is marked." }],
  review: null,
  checks: { passed: 6 },
  added: 176,
  removed: 22,
  tryIt: ["Open the ridge walk. The height line is under the map."],
  why: "Walkers cannot tell how steep the ridge is before they set out.",
};

const sunset: MergeCard = {
  ...base,
  id: "merge-sunset",
  slug: "lantern",
  part: "part-0",
  repo: "lantern",
  number: 17,
  name: "The lamp timer follows sunset",
  hours: 12.5,
  changes: [{ text: "The lamp turns on at sunset, and no longer at six." }],
  checks: { passed: 4 },
  added: 40,
  removed: 38,
  tryIt: ["After you deploy it, look at the time the lamp shows for tonight."],
  why: "In summer the lamp turns on three hours before dark.",
  goesLive: false,
};

const tools: MergeCard = {
  ...base,
  id: "merge-tools",
  slug: "workshop",
  part: "part-0",
  repo: "workshop",
  number: 461,
  name: "Tool settings saved on one device stay put",
  hours: 9,
  changes: [
    { text: "A tablet left open no longer overwrites what you saved on the phone." },
    { text: "When both changed, you are asked which one to keep." },
  ],
  added: 4775,
  removed: 164,
  tryIt: ["Change a setting on the phone, then a different one on the tablet.", "Both are still there."],
  why: "A tablet that was left open saves everything it knows, and that undoes newer settings.",
};

const stars: MergeCard = {
  ...base,
  id: "merge-stars",
  slug: "sky",
  part: "part-0",
  repo: "night-sky",
  number: 33,
  name: "Star names gain their other spellings",
  hours: 13,
  changes: [{ text: "Each star lists the other ways people write its name." }, { text: "Search finds a star by any of them." }],
  checks: null,
  added: 260,
  removed: 14,
  tryIt: ["Search for a star by its older name."],
  why: "Old books spell the names another way, so search finds nothing.",
};

const lamp: MergeCard = {
  ...base,
  id: "merge-lamp",
  slug: "lantern",
  part: "part-0",
  repo: "lantern",
  number: 18,
  name: "The lamp reads its key from the locked box",
  hours: 12.8,
  changes: [{ text: "The lamp's key moves out of the settings file and into the locked box." }, { text: "The lamp says so when it cannot read the key." }],
  checks: { passed: 4 },
  added: 61,
  removed: 12,
  secrets: true,
  tryIt: ["After you deploy it, turn the lamp on from the phone."],
  why: "The lamp's key sits in a plain file that every copy of the project holds.",
  goesLive: false,
};

const ALL: MergeCard[] = [ridge, tools, stars, lamp, ...RECIPES, sunset];

export const CHANGED = {
  changed: true,
  changes: [...soup.changes, { text: "The soup's photo loads faster on the phone.", fresh: true }],
  review: { by: "Claude Opus", hours: 3, stale: true },
  added: 251,
  removed: 98,
} satisfies Partial<MergeCard>;

const ON_SOUP: Partial<Record<DataSet, Partial<MergeCard>>> = {
  changed: CHANGED,
  conflict: { clash: true },
  refused: { outcome: "refused" },
  failing: { checks: { passed: 5, failed: "Phone sizes" } },
  offline: { outcome: "lostnothing" },
  lostmerged: { outcome: "lostmerged" },
  lostunknown: { outcome: "lostunknown" },
  overtaken: { outcome: "overtaken" },
  deployfailed: { outcome: "deployfailed" },
  long: {
    name: "The front page shows the soup of the day, the bread that goes with it and who is cooking, for every kitchen in the house",
    repo: "recipes-and-kitchen-notes-for-the-whole-house",
    number: 12214,
    hours: 340,
    changes: [
      { text: "The front page opens with today's soup, its photo, the bread that goes with it and the name of whoever is cooking, in that order on every screen." },
      { text: "A day with no soup shows the newest dish instead, and says why." },
      { text: "Notes saved as winter-kitchen/soups/leek-and-potato-with-brown-bread-and-butter.final keep their name." },
      { text: "The old row of six photos is gone from the front page, the menu and the printed sheet." },
      { text: "Each kitchen can hide the bread." },
      { text: "The cook's name can be left out." },
    ],
    review: null,
    checks: null,
    secrets: true,
    added: 14775,
    removed: 12709,
    tryIt: [
      "Open the front page on the phone, on the tablet in the kitchen and on the big screen in the hall, and look for today's soup at the top of each.",
      "Then take the soup away in the list and open the front page again.",
    ],
  },
};

const CARD_OF: Partial<Record<DataSet, string>> = {
  unreviewed: ridge.id,
  nochecks: stars.id,
  secrets: lamp.id,
  large: tools.id,
};

export const openedBy = (set: DataSet) => CARD_OF[set] ?? SOUP;

export const cardsFor = (set: DataSet): MergeCard[] => ALL.map((card) => (card.id === SOUP ? { ...card, ...ON_SOUP[set] } : card));

export const undoId = (id: string) => `${id}-undo`;

export function undoOf(card: MergeCard, wasLive: boolean): MergeCard {
  return {
    ...card,
    id: undoId(card.id),
    number: card.number + 40,
    name: `Take back: ${card.name}`,
    hours: 0,
    changes: [{ text: "Only this change is removed." }, { text: "Anything merged since stays." }],
    review: null,
    checks: { passed: card.checks?.passed ?? 0 },
    added: card.removed,
    removed: card.added,
    tryIt: [],
    why: "",
    changed: false,
    clash: false,
    outcome: undefined,
    undoes: { number: card.number, wasLive },
  };
}
