import type { Buzz, Buzzes, BuzzKind, KindChange } from "@/api/buzzes";

import { at, type DataSet } from "../morning/data";

export const BUZZ_FAILS = ["refresh", "save", "slow"] as const;
export type BuzzFail = (typeof BUZZ_FAILS)[number] | null;

const kind = (id: string, name: string, group: BuzzKind["group"], over: Partial<BuzzKind> = {}): BuzzKind => ({
  id,
  name,
  group,
  on: group !== "never",
  when: "",
  muted_at: null,
  repeats: null,
  at_night: false,
  can_mute: false,
  ...over,
});

const KINDS: BuzzKind[] = [
  kind("question", "Sazed has a question", "needs"),
  kind("permission", "Something to approve", "needs"),
  kind("merge_call", "A pull request to merge", "needs", { can_mute: true }),
  kind("asked", "Something you asked for", "needs"),
  kind("service_down", "A service is down", "broke", { at_night: true }),
  kind("storage_warning", "Storage is filling up", "broke", { repeats: "worse" }),
  kind("run_failed", "A job or automation failed", "broke", { can_mute: true, repeats: "worse" }),
  kind("deploy_failed", "A deploy failed", "broke", { can_mute: true, repeats: "worse" }),
  kind("spend_warning", "Spending is high", "broke"),
  kind("bill", "A bill is due", "date"),
  kind("task", "A task is due", "date"),
  kind("job_done", "A job finished", "never"),
  kind("brief", "Morning brief and scout", "never"),
  kind("session_quiet", "A session went quiet", "never"),
  kind("recovered", "A service is back", "never"),
];

const SOMETIMES: Record<string, string> = {
  run_failed: "Once, until it works again",
  deploy_failed: "Once, until one works again",
  spend_warning: "Each time it passes a limit",
  bill: "At 09:00 the day before",
  task: "At 09:00 on the day",
};

function when(k: BuzzKind): string {
  if (!k.on) return k.muted_at ? "Muted itself, waits in Held back" : "Waits in Held back";
  const base = k.repeats === "daily" ? "Once a day until it's fixed" : (SOMETIMES[k.id] ?? (k.repeats ? "Once, then only if it gets worse" : "Every time"));
  return k.at_night ? `${base}, day or night` : base;
}

const buzz = (id: string, at: string, title: string, why: string, kindId: string, over: Partial<Buzz> = {}): Buzz => ({
  id,
  at,
  title,
  why,
  kind: kindId,
  times: 1,
  state: "held",
  open: `job:${id}`,
  url: null,
  message: `${title}. ${why}.`,
  corrected: null,
  can_correct: true,
  ...over,
});
const loud = { state: "buzzed" } as const;

const REAL: Buzzes = {
  quiet_until: null,
  waiting: [],
  held: [
    buzz("h1", at(0, "17:14"), "Main storage is 80% full", "No worse than when it last buzzed", "storage_warning", { times: 4 }),
    buzz("h5", at(-2, "07:03"), "Daily scout failed", "Still failing since Saturday", "run_failed", { times: 2 }),
    buzz("h2", at(0, "08:00"), "Morning brief", "News, nothing for you to do", "brief"),
    buzz("h3", at(0, "07:05"), "Scout: 2 finds", "News, nothing for you to do", "brief"),
    buzz("h4", at(-1, "21:30"), "Research done: small reading-list apps", "News, nothing for you to do", "job_done"),
    buzz("h6", at(-4, "15:44"), "A session went quiet", "Often still working", "session_quiet", { times: 6 }),
  ],
  buzzed: [
    buzz("b1", at(0, "16:00"), "Research failed: Python version support", "Something broke", "run_failed", loud),
    buzz("b2", at(0, "07:00"), "Media storage is 85% full", "Something broke. Waited from 03:01", "storage_warning", loud),
    buzz("b3", at(-3, "07:03"), "Daily scout failed", "Something broke", "run_failed", loud),
    buzz("b4", at(-5, "15:14"), "Research needs your input", "Something needs you", "question", loud),
    buzz("b5", at(-6, "18:20"), "Sazed's answer", "Something needs you", "asked", {
      ...loud,
      open: null,
      message: "The library closes at 20:00 today.\nIt opens again tomorrow at 10:00.",
    }),
  ],
  kinds: KINDS,
};

const LONG = "Research failed: does the newest release of the database library support the newest Python, and from exactly which version";
const WORST: Buzzes = {
  quiet_until: "07:00",
  waiting: [
    buzz("q1", at(0, "00:40"), "Research failed: small reading-list apps with a way to save a page for later on the phone", "Came in while quiet", "run_failed", { state: "waiting" }),
    buzz("q2", at(0, "02:15"), "Research needs your input", "Came in while quiet", "question", { state: "waiting" }),
  ],
  held: [
    buzz("w0", at(0, "03:20"), "A deploy failed: notes", "Fixed itself before it buzzed", "deploy_failed", { can_correct: false }),
    ...Array.from({ length: 45 }, (_, i) =>
      i % 3
        ? buzz(`h${i}`, at(i % 2 ? 0 : -1, "13:20"), "A deploy failed: a service with quite a long name", "Muted itself. You left the last 3 alone", "deploy_failed", { times: 128 })
        : buzz(`h${i}`, at(-(i % 7), "09:10"), LONG, "Still failing since Saturday", "run_failed", { times: 12 })
    ),
  ],
  buzzed: Array.from({ length: 31 }, (_, i) =>
    i % 2
      ? buzz(`x${i}`, at(-(i % 7), "10:05"), `${LONG}, question ${i}`, "Something broke", "run_failed", loud)
      : buzz(`x${i}`, at(-(i % 7), "03:58"), "Five services are down", "Something broke", "service_down", loud)
  ),
  kinds: KINDS.map((k) =>
    k.id === "deploy_failed" || k.id === "merge_call" ? { ...k, on: false, muted_at: at(-1, "12:00") } : { ...k, name: k.id === "task" ? "A task, a deadline or anything else with a date is due" : k.name }
  ),
};

const EMPTY: Buzzes = { quiet_until: null, waiting: [], held: [], buzzed: [], kinds: KINDS };

const lower = (text: string) => text.charAt(0).toLowerCase() + text.slice(1);

function correction(row: Buzz, kind: BuzzKind): [string, KindChange | null] {
  if (row.state === "waiting") return ["This one won't buzz at 07:00.", null];
  if (row.state === "buzzed") {
    const loss = kind.group === "never" ? "" : " Your phone won't tell you about these.";
    return [`"${kind.name}" is now held back.${loss}`, { on: false }];
  }
  const change: KindChange = kind.on && !row.why.startsWith("News") ? { on: true, repeats: "daily" } : { on: true };
  return [`"${kind.name}" now buzzes ${lower(when({ ...kind, ...change, muted_at: null }))}.`, change];
}

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
const wait = (ms: number) => new Promise((done) => setTimeout(done, ms));

export function createBuzzAnswers(set: DataSet, fail: BuzzFail) {
  let now: Buzzes = structuredClone(set === "worst" ? WORST : set === "empty" ? EMPTY : REAL);
  const started = Date.now();
  const before = new Map<string, BuzzKind>();
  const reply = () => json({ ...now, kinds: now.kinds.map((k) => ({ ...k, when: when(k) })) });
  const forget = (id: string) => {
    before.delete(id);
    const clear = (b: Buzz) => (b.kind === id && b.state !== "waiting" ? { ...b, corrected: null } : b);
    now = { ...now, held: now.held.map(clear), buzzed: now.buzzed.map(clear) };
  };
  const setKind = (id: string, change: Partial<BuzzKind>) => {
    now = { ...now, kinds: now.kinds.map((k) => (k.id === id ? { ...k, ...change, muted_at: null } : k)) };
  };
  return async (url: URL, init?: RequestInit): Promise<Response> => {
    const path = url.pathname.replace(/^.*\/buzzes/, "");
    if (set === "loading") return new Promise(() => {});
    if (set === "error" || set === "broken") return json({ detail: "down" }, 503);
    await wait(150);
    if (!init?.method || init.method === "GET") {
      return fail === "refresh" && Date.now() - started > 1500 ? json({ detail: "down" }, 503) : reply();
    }
    const [, id, action] = path.split("/");
    const row = [...now.waiting, ...now.held, ...now.buzzed].find((b) => b.id === id);
    if (action === "opened") return row ? new Response(null, { status: 204 }) : json({ detail: "gone" }, 404);
    if (fail === "save") return json({ detail: "refused" }, 422);
    if (fail === "slow") return json({ detail: "down" }, 503);
    const kindId = path.match(/^\/kinds\/(.+)$/)?.[1];
    if (kindId) {
      const { muted, ...change } = JSON.parse(String(init.body)) as KindChange;
      forget(kindId);
      if (muted) now = { ...now, kinds: now.kinds.map((k) => (k.id === kindId ? { ...k, on: false, muted_at: at(-1, "12:00") } : k)) };
      else setKind(kindId, change);
      return reply();
    }
    if (!row) return json({ detail: "gone" }, 404);
    const undoing = init.method === "DELETE";
    const shown = init.body ? (JSON.parse(String(init.body)) as { state?: Buzz["state"] }).state : undefined;
    if (shown && shown !== row.state) return json({ detail: "changed" }, 409);
    const kind = now.kinds.find((k) => k.id === row.kind)!;
    const [said, change] = correction(row, kind);
    const was = before.get(row.kind);
    if (change) forget(row.kind);
    const same = (b: Buzz) => (change ? b.kind === row.kind && b.state === row.state : b.id === row.id);
    const mark = (b: Buzz) => (same(b) ? { ...b, corrected: undoing ? null : said } : b);
    now = { ...now, waiting: now.waiting.map(mark), held: now.held.map(mark), buzzed: now.buzzed.map(mark) };
    if (undoing && change && was) now = { ...now, kinds: now.kinds.map((k) => (k.id === row.kind ? was : k)) };
    if (!undoing && change) {
      setKind(kind.id, change);
      before.set(kind.id, kind);
    }
    return reply();
  };
}
