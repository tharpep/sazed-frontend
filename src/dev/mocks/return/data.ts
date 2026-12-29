import type { FullNote, Note, SavedLink } from "@/api/notes";
import type { NoteBack, Returns, Routine, RoutineDraft } from "@/api/returns";
import { localDay } from "@/features/home/swaps";
import { addDays, caughtUp, daysBetween, firstNext, nextAfter, sameTiming } from "@/features/returns/returns";

import { at, createAnswers, type DataSet, type Fail } from "../morning/data";

const today = localDay(new Date());
const ago = (n: number) => addDays(today, -n);

function routine(key: string, title: string, rhythm: Routine["rhythm"], last_done: string | null, gaps: number[] = []): Routine {
  return { kind: "routine", key, title, rhythm, last_done, next: firstNext({ rhythm, last_done }, today), gaps, can_undo: false };
}

const weekdayIn = (days: number) => new Date(`${addDays(today, days)}T12:00`).getDay();

const LONG =
  "Read the long comparison of three ways to keep bread fresh and decide whether the wooden box from the market is worth its price before the spring";
const UNBROKEN = "https://example.com/reading/a-very-long-address-with-no-breaks-in-it-at-all-0123456789-0123456789-0123456789";

interface NoteSpec {
  id: string;
  title: string;
  text: string;
  saved: number;
  on: string | null;
  topic?: string;
  links?: SavedLink[];
}

const NOTES: NoteSpec[] = [
  {
    id: "bike-lights",
    title: "Bike lights: the clip one or the strap one?",
    text: "Bike lights: the clip one or the strap one?\nThe clip one slips on thick bars. Measure mine first.",
    saved: 26,
    on: today,
    topic: "Home",
  },
  { id: "shelf", title: "Shelf for the desk, sizes", text: "Shelf for the desk, sizes\n60 by 20, and it must clear the lamp.", saved: 3, on: addDays(today, 4), topic: "Home" },
  { id: "film", title: "The film about the lighthouse", text: "The film about the lighthouse\nTwo people said it is worth the big screen.", saved: 12, on: addDays(today, 4) },
  { id: "garden", title: "Sow the peas under the window", text: "Sow the peas under the window", saved: 40, on: addDays(today, 61), topic: "Garden" },
  { id: "camera", title: "Sell the old camera once the new one is settled", text: "Sell the old camera once the new one is settled", saved: 9, on: addDays(today, 29) },
  { id: "soup", title: "Soup with the roasted peppers", text: "Soup with the roasted peppers\nHalf the salt next time.", saved: 1, on: null, topic: "Cooking" },
  { id: "plus", title: "A plus button on every page", text: "A plus button on every page", saved: 1, on: null },
];

const ROUTINES = () => [
  routine("sheets", "Change the bed sheets", { from: "done", every: 2, unit: "weeks" }, ago(15), [15, 13, 16]),
  routine("bins", "Put the bins out", { from: "weekday", weekday: weekdayIn(1) }, ago(6)),
  routine("filter", "Water filter", { from: "done", every: 3, unit: "months" }, ago(38), [70, 64, 68]),
  routine("rent", "Pay the rent", { from: "monthday", day: 5 }, ago(24)),
  routine("air", "Air filter", { from: "done", every: 6, unit: "months" }, ago(20)),
  routine("brush", "Toothbrush head", { from: "done", every: 3, unit: "months" }, ago(80)),
];

const WORST_NOTES: NoteSpec[] = [
  { id: "long", title: LONG, text: `${LONG}\n${LONG}\n${LONG}`, saved: 420, on: ago(9), topic: "Cooking" },
  { id: "address", title: UNBROKEN, text: UNBROKEN, saved: 31, on: ago(1) },
  ...NOTES,
  ...Array.from({ length: 14 }, (_, i) => ({ id: `n${i}`, title: `Idea number ${i + 1} from the notebook`, text: "", saved: 5 + i, on: addDays(today, 6 + i * 24) })),
];

const WORST_ROUTINES = () => [
  routine("w-long", LONG, { from: "done", every: 365, unit: "days" }, ago(500)),
  routine("w-new", "Descale the kettle", { from: "done", every: 6, unit: "weeks" }, null),
  { ...routine("w-missed", "Leave the glass out for collection", { from: "weekday", weekday: weekdayIn(-2) }, ago(16)), next: ago(2) },
  ...ROUTINES(),
  ...Array.from({ length: 9 }, (_, i) => routine(`w${i}`, `House job number ${i + 1}`, { from: "done", every: i + 2, unit: "weeks" }, ago(i * 4))),
];

interface State {
  notes: NoteSpec[];
  routines: Routine[];
}

const START: Record<DataSet, () => State> = {
  real: () => ({ notes: NOTES, routines: ROUTINES() }),
  worst: () => ({ notes: WORST_NOTES, routines: WORST_ROUTINES() }),
  empty: () => ({ notes: [], routines: [] }),
  error: () => ({ notes: [], routines: [] }),
  loading: () => ({ notes: [], routines: [] }),
  broken: () => ({ notes: NOTES, routines: ROUTINES() }),
};

const folder = (n: NoteSpec) => (n.topic ? ("notes" as const) : ("inbox" as const));
const pathOf = (n: NoteSpec) => (n.topic ? `notes/${n.topic}/${n.id}.md` : `inbox/${n.id}.md`);

const listed = (n: NoteSpec): Note => ({
  path: pathOf(n),
  folder: folder(n),
  title: n.title,
  time: at(-n.saved, "18:20"),
  source: null,
  excerpt: n.text || n.title,
  match: null,
  topic: n.topic ?? null,
  filed: null,
  pinned: false,
  list: null,
  links: n.links ?? [],
  back_on: n.on,
});

const opened = (n: NoteSpec): FullNote => ({
  path: pathOf(n),
  folder: folder(n),
  title: n.title,
  time: at(-n.saved, "18:20"),
  source: null,
  text: n.text || n.title,
  version: "1",
  topic: n.topic ?? null,
  filed: null,
  pinned: false,
  list: null,
  links: n.links ?? [],
  back_on: n.on,
});

const coming = (n: NoteSpec): NoteBack => ({
  kind: "note",
  key: `note:${n.id}`,
  path: pathOf(n),
  title: n.title,
  excerpt: n.text.split("\n").slice(1).join("\n"),
  saved: ago(n.saved),
  on: n.on!,
});

const returnsOf = (s: State): Returns => ({ notes: s.notes.filter((n) => n.on !== null).map(coming), routines: s.routines.map((r) => caughtUp(r, today)) });

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
const down = () => json({ detail: "not answering" }, 503);
const wait = (ms: number) => new Promise((done) => setTimeout(done, ms));

function act(state: State, key: string, verb: string, body: { on?: string }): State {
  const note = key.startsWith("note:") ? key.slice(5) : null;
  if (note) return { ...state, notes: state.notes.map((n) => (n.id === note ? { ...n, on: verb === "later" ? body.on! : null } : n)) };
  if (verb === "drop") return { ...state, routines: state.routines.filter((r) => r.key !== key) };
  return {
    ...state,
    routines: state.routines.map((r) => {
      if (r.key !== key) return r;
      if (verb === "later") return { ...r, next: body.on! };
      if (verb === "skip") return { ...r, next: nextAfter(r, today) };
      return { ...r, last_done: today, next: nextAfter(r, today), can_undo: true, gaps: r.last_done ? [...r.gaps, daysBetween(r.last_done, today)] : r.gaps };
    }),
  };
}

function undone(state: State, was: State | undefined, key: string): State {
  if (!was) return state;
  const back = <T extends { [k in K]: string }, K extends string>(now: T[], then: T[], name: K, id: string): T[] => {
    const old = then.find((x) => x[name] === id);
    if (!old) return now;
    return now.some((x) => x[name] === id) ? now.map((x) => (x[name] === id ? old : x)) : [...now, old];
  };
  if (key.startsWith("note:")) return { ...state, notes: back(state.notes, was.notes, "id", key.slice(5)) };
  return { ...state, routines: back(state.routines, was.routines, "key", key) };
}

export function createReturnAnswers(set: DataSet, fail: Fail | "returns" | "act" | "before") {
  const base = createAnswers(set, fail === "returns" || fail === "act" || fail === "before" ? null : fail);
  let state = START[fail === "before" ? "empty" : set]();
  const before = new Map<string, State>();
  const startedAt = performance.now();
  return async (url: URL, init?: RequestInit): Promise<Response> => {
    const path = decodeURIComponent(url.pathname).replace(/^\/(api|gw)(?=\/)/, "").replace(/\/$/, "");
    const ours = path.startsWith("/returns") || path.startsWith("/vault");
    if (!ours) return base(url, init);
    if (set === "loading") return new Promise(() => {});
    if (set === "error" || (fail === "returns" && path.startsWith("/returns"))) return down();
    if (fail === "refresh" && performance.now() - startedAt > 3000) return down();
    const body = init?.body ? JSON.parse(String(init.body)) : {};
    if (init?.method === "POST") {
      await wait(350);
      if (fail === "act") return down();
      if (path === "/vault/back") {
        state = { ...state, notes: state.notes.map((n) => (pathOf(n) === body.path ? { ...n, on: body.on } : n)) };
        return json({ path: body.path, back_on: body.on, version: "2" });
      }
      if (path.startsWith("/returns/routines")) {
        const draft = body as RoutineDraft;
        const key = path.split("/")[3] ?? `r${Date.now()}`;
        const old = state.routines.find((r) => r.key === key);
        const saved: Routine = { kind: "routine", key, ...draft, next: old && sameTiming(old, draft) ? old.next : firstNext(draft, today), gaps: old?.gaps ?? [], can_undo: false };
        state = { ...state, routines: old ? state.routines.map((r) => (r.key === key ? saved : r)) : [...state.routines, saved] };
        return json(returnsOf(state));
      }
      if (path.startsWith("/returns/")) {
        const [, , key, verb] = path.split("/");
        if (verb === "undo") state = undone(state, before.get(key), key);
        else {
          before.set(key, state);
          state = act(state, key, verb, body);
        }
        return json(returnsOf(state));
      }
      return json({ path: "inbox/new.md", captured: at(0, "08:00") });
    }
    if (path === "/returns") return json(returnsOf(state));
    if (path === "/vault/note") {
      const found = state.notes.find((n) => pathOf(n) === url.searchParams.get("path"));
      return found ? json(opened(found)) : json({ detail: "gone" }, 404);
    }
    if (path === "/vault/topics") return json({ topics: ["Home", "Garden", "Cooking"].map((name) => ({ name, count: 3 })) });
    if (path === "/vault/notes") {
      const pinned = url.searchParams.get("pinned") === "true";
      const topic = url.searchParams.get("topic");
      const notes = pinned ? [] : state.notes.filter((n) => !topic || n.topic === topic).map(listed);
      return json({ notes, total: notes.length });
    }
    return base(url, init);
  };
}
