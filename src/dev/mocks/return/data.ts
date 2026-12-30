import type { FullNote, Note, SavedLink } from "@/api/notes";
import type { Routine, RoutineDraft } from "@/api/returns";
import { localDay } from "@/features/home/swaps";
import { addDays, daysBetween, firstNext, sameTiming } from "@/features/returns/returns";

import { at, createAnswers, type DataSet, type Fail } from "../morning/data";

const today = localDay(new Date());
const ago = (n: number) => addDays(today, -n);

function routine(key: string, title: string, rhythm: Routine["rhythm"], last_done: string | null, gaps: number[] = []): Routine {
  return { kind: "routine", key, title, rhythm, last_done, next: firstNext({ rhythm, last_done }, today), gaps, ticked_today: false, rev: 1 };
}

function nextAfter({ rhythm, next }: Routine): string {
  if (rhythm.from === "done") return firstNext({ rhythm, last_done: today }, today);
  const from = addDays(next, 1);
  return firstNext({ rhythm, last_done: null }, from > today ? from : today);
}

function caughtUp(r: Routine): Routine {
  if (r.rhythm.from === "done" || r.next >= today) return r;
  const newer = firstNext({ rhythm: r.rhythm, last_done: null }, addDays(r.next, 1));
  return addDays(newer, -1) <= today ? caughtUp({ ...r, next: newer }) : r;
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

const listedRoutines = (s: State) => ({ routines: s.routines.map(caughtUp).map(({ kind: _kind, key, ...r }) => ({ id: key, ...r })) });

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
const down = () => json({ detail: "not answering" }, 503);
const wait = (ms: number) => new Promise((done) => setTimeout(done, ms));

function act(r: Routine, verb: string, on?: string): Routine {
  if (verb === "later") return { ...r, next: on! };
  if (verb === "skip") return { ...r, next: nextAfter(r) };
  return { ...r, last_done: today, next: nextAfter(r), ticked_today: true, gaps: r.last_done ? [...r.gaps, daysBetween(r.last_done, today)] : r.gaps };
}

export function createReturnAnswers(set: DataSet, fail: Fail | "returns" | "act" | "before" | "changed" | "routines" | "dates" | "lost") {
  const own = ["returns", "act", "before", "changed", "routines", "dates", "lost"].some((f) => f === fail);
  const base = createAnswers(set, own ? null : (fail as Fail));
  let state = START[fail === "before" ? "empty" : set]();
  const before = new Map<string, Routine>();
  const startedAt = performance.now();

  const change = (key: string, to: (r: Routine) => Routine) => {
    state = { ...state, routines: state.routines.map((r) => (r.key === key ? { ...to(r), rev: r.rev + 1 } : r)) };
    return json(listedRoutines(state));
  };

  function tap(key: string, verb: string, body: { rev: number; on?: string }): Response {
    const stopped = !state.routines.some((r) => r.key === key);
    const now = state.routines.find((r) => r.key === key) ?? before.get(key);
    if (!now) return json({ detail: "no such routine" }, 404);
    if (verb === "undo") {
      if (!stopped) return change(key, () => before.get(key)!);
      state = { ...state, routines: [...state.routines, { ...now, rev: now.rev + 2 }] };
      return json(listedRoutines(state));
    }
    if (now.rev !== body.rev || fail === "changed") return json({ detail: "this routine changed since it was shown" }, 409);
    before.set(key, now);
    if (verb !== "stop") return change(key, (r) => act(caughtUp(r), verb, body.on));
    state = { ...state, routines: state.routines.filter((r) => r.key !== key) };
    return json(listedRoutines(state));
  }

  function save(key: string, { title, rhythm, last_done }: RoutineDraft): Response {
    const draft = { title, rhythm, last_done };
    if (state.routines.some((r) => r.key === key)) {
      return change(key, (r) => ({ ...r, ...draft, next: sameTiming(r, draft) ? r.next : firstNext(draft, today) }));
    }
    state = { ...state, routines: [...state.routines, { ...routine(key, title, rhythm, last_done) }] };
    return json(listedRoutines(state));
  }

  return async (url: URL, init?: RequestInit): Promise<Response> => {
    const answer = await reply(url, init);
    const saves = url.pathname.includes("/routines") || url.pathname.includes("/vault/mark");
    return fail === "lost" && saves && init?.method && init.method !== "GET" ? down() : answer;
  };

  async function reply(url: URL, init?: RequestInit): Promise<Response> {
    const path = decodeURIComponent(url.pathname).replace(/^\/(api|gw)(?=\/)/, "").replace(/\/$/, "");
    const dated = path === "/vault/notes" && url.searchParams.get("back") === "true";
    const routines = path.startsWith("/routines");
    if (!routines && !path.startsWith("/vault")) return base(url, init);
    if (set === "loading") return new Promise(() => {});
    if (set === "error" || (fail === "returns" && (routines || dated)) || (fail === "routines" && routines) || (fail === "dates" && dated)) return down();
    if (fail === "refresh" && performance.now() - startedAt > 3000) return down();
    const body = init?.body ? JSON.parse(String(init.body)) : {};
    if (init?.method && init.method !== "GET") {
      await wait(350);
      if (fail === "act") return down();
      if (path === "/vault/mark") {
        state = { ...state, notes: state.notes.map((n) => (pathOf(n) === body.path ? { ...n, on: body.back_on || null } : n)) };
        return json({ path: body.path, pinned: false, list: null, back_on: body.back_on || null, version: "2" });
      }
      if (routines) {
        const [, , key, verb] = path.split("/");
        return init.method === "PUT" ? save(key, body as RoutineDraft) : tap(key, verb, body);
      }
      return json({ path: "inbox/new.md", captured: at(0, "08:00") });
    }
    if (routines) return json(listedRoutines(state));
    if (path === "/vault/note") {
      const found = state.notes.find((n) => pathOf(n) === url.searchParams.get("path"));
      return found ? json(opened(found)) : json({ detail: "gone" }, 404);
    }
    if (path === "/vault/topics") return json({ topics: ["Home", "Garden", "Cooking"].map((name) => ({ name, count: 3 })) });
    if (path === "/vault/notes") {
      const pinned = url.searchParams.get("pinned") === "true";
      const topic = url.searchParams.get("topic");
      const notes = pinned ? [] : state.notes.filter((n) => (!dated || n.on !== null) && (!topic || n.topic === topic)).map(listed);
      return json({ notes, total: notes.length });
    }
    return base(url, init);
  }
}
