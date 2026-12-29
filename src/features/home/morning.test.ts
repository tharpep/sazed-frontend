import { afterEach, describe, expect, it, vi } from "vitest";

import type { Approval } from "@/api/approvals";
import type { BoardCard } from "@/api/board";
import type { CommandSummary, DoneJob, NeedsCard } from "@/api/command";
import type { CalendarEvent, Task } from "@/api/display";
import type { Digest, DigestLine } from "@/api/record";
import type { Session } from "@/api/sessions";

import { linesOf, missedLine, missedSince, secondLine, waitingCount, waitingFrom, waitingLine, waitingTitle, type Missing, type Sources } from "./morning";

const at = (hour: number, minute = 0, day = 10) => new Date(2026, 11, day, hour, minute);
const iso = (hour: number, minute = 0, day = 10) => at(hour, minute, day).toISOString();

const NOW = at(12);
const SINCE = at(9);

const command = (over: Partial<CommandSummary> = {}): CommandSummary => ({
  needs: [],
  working: [],
  done: { succeeded: 0, failed: 0, latest: [], window_hours: 24 },
  ...over,
});

const sources = (over: Partial<Sources> = {}): Sources => ({
  command: command(),
  cards: [],
  tasks: [],
  events: [],
  services: [],
  held: [],
  notes: [],
  projects: [],
  jobs: [],
  confirmations: 0,
  ...over,
});

const lines = (over: Partial<Sources> = {}) => linesOf(sources(over), NOW, SINCE);

const task = (id: string, due: string): Task => ({ id, title: `Task ${id}`, status: "needsAction", due, list_name: "Tasks" });

const event = (id: string, start: string, over: Partial<CalendarEvent> = {}): CalendarEvent => ({
  id,
  title: `Event ${id}`,
  start,
  end: start,
  all_day: false,
  ...over,
});

const card = (id: string, over: Partial<BoardCard> = {}) =>
  ({ id, title: `Card ${id}`, stage: "next", next: "", rank: 1, done_at: null, ...over }) as BoardCard;

const needs = (id: string, over: Partial<NeedsCard> = {}) =>
  ({ id, title: `Card ${id}`, next: "", actions: [], question: null, job_status: null, job_id: null, ...over }) as NeedsCard;

const asking = (id: string) =>
  needs(id, { question: "Which branch?", actions: [{ id: "answer", label: "Answer", takes_text: true }] });

const held = (id: string) => ({ id, kind: "held_action", title: "Restart the container" }) as unknown as Approval;

const failedJob = (id: string): DoneJob => ({ job_id: id, title: id, status: "failed", repo: null, finished_at: iso(10) });

const shipped = (id: string) => card(id, { stage: "done", done_at: iso(10) });

describe("the order of priorities", () => {
  it("puts due tasks first by due date, then all-day events, then ranked cards by rank", () => {
    const { candidates } = lines({
      cards: [card("second", { rank: 2 }), card("first", { rank: 1, stage: "needs_me" })],
      events: [event("fair", iso(0), { all_day: true })],
      tasks: [task("today", iso(12)), task("late", iso(12, 0, 8))],
    });

    expect(candidates.map((c) => c.key)).toEqual(["task:late", "task:today", "event:fair", "first", "second"]);
  });

  it("keeps tasks due the same day in one order, whichever list answers first", () => {
    const [a, b] = [task("a", iso(12)), task("b", iso(12))];
    const keys = (tasks: Task[]) => lines({ tasks }).candidates.map((c) => c.key);

    expect(keys([b, a])).toEqual(["task:a", "task:b"]);
    expect(keys([a, b])).toEqual(["task:a", "task:b"]);
  });

  it("says a task is due today, or which day it was due", () => {
    const { candidates } = lines({ tasks: [task("today", iso(12)), task("late", iso(12, 0, 8))] });

    expect(candidates.map((c) => c.why)).toEqual(["Was due on Tuesday", "Due today"]);
  });

  it("leaves out cards that are unranked, parked, waiting for an answer, or not up next", () => {
    const { candidates } = lines({
      command: command({ needs: [asking("asks")] }),
      cards: [
        card("unranked", { rank: null }),
        card("parked", { tier: "parked" }),
        card("asks"),
        card("doing", { stage: "doing" }),
        card("done", { stage: "done" }),
        card("kept", { rank: 7 }),
      ],
    });

    expect(candidates.map((c) => c.key)).toEqual(["kept"]);
    expect(candidates[0].why).toBe("Number 7 on your board");
  });

  it("does not list a timed appointment as a priority", () => {
    expect(lines({ events: [event("call", iso(15))] }).candidates).toEqual([]);
  });
});

describe("the words under a priority", () => {
  const under = (over: Partial<BoardCard>) => secondLine(lines({ cards: [card("a", { rank: 2, ...over })] }).candidates[0]);

  it.each(["Plan to approve", "Ready to start"])("says what the card is while the board reads %s", (next) => {
    expect(under({ next, about: "Arm one adapter." })).toBe("Arm one adapter.");
  });

  it("says a step that needs a person before what the card is", () => {
    expect(under({ next: "Plan changed since approval", about: "Arm one adapter." })).toBe("Plan changed since approval");
    expect(under({ next: "Ready to merge", about: "Arm one adapter." })).toBe("Ready to merge");
  });

  it("falls back to the card's place on the board", () => {
    expect(under({ next: "Plan to approve", about: null })).toBe("Number 2 on your board");
    expect(under({ next: "Plan to approve" })).toBe("Number 2 on your board");
  });

  it("keeps the step a ready card waits for, for its panel", () => {
    const [ready] = lines({ cards: [card("a", { next: "Ready to start", about: "Arm one adapter." })] }).candidates;
    expect(ready.nextStep).toBe("Ready to start");
    expect(under({ next: "Ready to start" })).toBe("Ready to start");
  });

  it("does not repeat the title", () => {
    expect(under({ next: "Plan to approve", about: "Card a." })).toBe("Number 2 on your board");
  });
});

describe("a due date west of UTC", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("reads a task due today as due today, and yesterday's as late", () => {
    vi.stubEnv("TZ", "America/New_York");
    const now = new Date(2026, 11, 10, 9);
    expect(now.getTimezoneOffset()).toBe(300);

    const { candidates } = linesOf(
      sources({ tasks: [task("today", "2026-12-10T00:00:00.000Z"), task("late", "2026-12-09T00:00:00.000Z")] }),
      now,
      now
    );

    expect(candidates.map((c) => [c.key, c.why])).toEqual([
      ["task:late", "Was due on Wednesday"],
      ["task:today", "Due today"],
    ]);
  });
});

describe("what waits", () => {
  it("lists card and session questions, then held actions, then chat confirmations", () => {
    const session = { session_id: "s1", card: null, repo: "app", question: { text: "Allow it?" } } as unknown as Session;

    const { waiting } = lines({
      command: command({ needs: [asking("a1")], sessions: [session] }),
      held: [held("h1")],
      confirmations: 2,
    });

    expect(waiting.map((w) => w.id)).toEqual(["a1", "session:s1", "h1", "confirmations"]);
    expect(waitingCount(waiting)).toBe(5);
  });

  it("leaves cards ready to merge and stuck cards out", () => {
    const { waiting } = lines({
      command: command({ needs: [needs("merge", { next: "Ready to merge" }), needs("stuck", { next: "Waiting on CI" })] }),
    });

    expect(waiting).toEqual([]);
  });

  it("names the one thing that waits and where it came from", () => {
    const { waiting } = lines({ command: command({ needs: [asking("a1")] }) });

    expect(waitingLine(waiting)).toEqual({ title: "Which branch?", description: "Waiting for your answer: Card a1" });
  });

  it("counts several and leads with the first", () => {
    const { waiting } = lines({ command: command({ needs: [asking("a1")] }), held: [held("h1")] });

    expect(waitingLine(waiting)).toEqual({ title: "2 things wait for your answer", description: "First: Which branch?" });
    expect([waitingTitle(waiting[1]), waitingFrom(waiting[1])]).toEqual([
      "Restart the container?",
      "Sazed asks before it does this",
    ]);
  });
});

describe("what is dated today", () => {
  it("lists the timed appointments still ahead, earliest first, with a place when there is one", () => {
    const { dated } = lines({
      events: [
        event("dinner", iso(18, 30), { location: "  " }),
        event("earlier", iso(8)),
        event("fair", iso(0), { all_day: true }),
        event("dentist", iso(14, 5), { location: "Main Street" }),
      ],
    });

    expect(dated).toEqual([
      { id: "dentist", title: "Event dentist", clock: "14:05", place: "Main Street" },
      { id: "dinner", title: "Event dinner", clock: "18:30", place: null },
    ]);
  });

  it("keeps an appointment under way as the dated line until it ends", () => {
    const events = [event("later", iso(15)), event("call", iso(11, 30), { end: iso(12, 30) })];
    const datedAt = (now: Date) => linesOf(sources({ events }), now, SINCE).dated.map((e) => e.id);

    expect(datedAt(at(12, 29))).toEqual(["call", "later"]);
    expect(datedAt(at(12, 30))).toEqual(["later"]);
  });
});

describe("a source that failed", () => {
  const NONE: Missing = { services: null, waiting: null, priorities: null, dated: null, since: null };

  it("names nothing when everything answered", () => {
    expect(lines().missing).toEqual(NONE);
    expect(lines().complete).toBe(true);
  });

  it.each<[string, Partial<Sources>, Partial<Missing>]>([
    ["services", { services: null }, { services: "Couldn't check your services" }],
    [
      "the command summary",
      { command: null },
      { waiting: "Couldn't load questions for you", since: "Couldn't load what happened since you last looked" },
    ],
    ["held actions", { held: null }, { waiting: "Couldn't load approvals" }],
    [
      "the command summary and held actions",
      { command: null, held: null },
      { waiting: "Couldn't load questions and approvals", since: "Couldn't load what happened since you last looked" },
    ],
    [
      "the board",
      { cards: null },
      { priorities: "Couldn't load your board", since: "Couldn't load what happened since you last looked" },
    ],
    ["tasks", { tasks: null }, { priorities: "Couldn't load your tasks" }],
    ["one task list of several", { tasksPartial: true }, { priorities: "Couldn't load your tasks" }],
    ["chat confirmations", { confirmations: null }, { waiting: "Couldn't load chat confirmations" }],
    [
      "the board and tasks",
      { cards: null, tasks: null },
      { priorities: "Couldn't load your priorities", since: "Couldn't load what happened since you last looked" },
    ],
    ["the calendar", { events: null }, { dated: "Couldn't load today's appointments" }],
  ])("is named: %s", (_name, over, named) => {
    expect(lines(over).missing).toEqual({ ...NONE, ...named });
  });

  it.each<keyof Sources>(["command", "cards", "tasks", "events"])("leaves the day incomplete without %s", (source) => {
    expect(lines({ [source]: null }).complete).toBe(false);
  });
});

const ownLine = (id: string, over: Partial<DigestLine> = {}): DigestLine => ({
  id,
  kind: "did",
  at: iso(10),
  who: "Notes filer",
  tool: "vault_file_note",
  effect: null,
  target: null,
  outcome: "done",
  detail: null,
  verdict: null,
  ...over,
});

const digest = (own: DigestLine[], unreviewed = own.filter((l) => l.verdict === null && l.outcome !== "waiting").length): Digest => ({
  timezone: "Etc/UTC",
  start: iso(0, 0, 9),
  end: iso(0, 0, 11),
  lines: own,
  unreviewed,
  omitted: 0,
});

const briefOf = (changes = 0, jobs = 0) =>
  lines({
    cards: Array.from({ length: changes }, (_, i) => shipped(`c${i}`)),
    command: command({
      done: { succeeded: 0, failed: jobs, latest: Array.from({ length: jobs }, (_, i) => failedJob(`j${i}`)), window_hours: 24 },
    }),
  }).brief;

const four = [ownLine("a"), ownLine("b"), ownLine("c"), ownLine("d")];
const fourOneFailed = [...four.slice(0, 3), ownLine("d", { kind: "failed", outcome: "failed" })];

describe("missedLine without digest lines", () => {
  it.each<[number, number, string]>([
    [1, 0, "1 change went live"],
    [2, 0, "2 changes went live"],
    [0, 1, "1 job failed"],
    [0, 2, "2 jobs failed"],
    [2, 1, "2 changes went live, 1 job failed"],
  ])("words %i changes and %i failed jobs", (changes, jobs, title) => {
    expect(missedLine(briefOf(changes, jobs))).toMatchObject({ title, failed: jobs, any: true });
  });

  it("counts a stuck card as a failed job", () => {
    const { brief } = lines({ command: command({ needs: [needs("stuck", { next: "Waiting on CI" })] }) });

    expect(missedLine(brief)).toMatchObject({ title: "1 job failed", failed: 1 });
  });

  it.each([
    ["no digest", null],
    ["an empty digest", digest([])],
  ])("says nothing is new with %s, and has nothing to open", (_name, own) => {
    expect(missedLine(briefOf(), own)).toMatchObject({ title: "Nothing new", failed: 0, any: false });
  });
});

describe("missedLine with digest lines", () => {
  it("does not lengthen the words for changes and failures", () => {
    expect(missedLine(briefOf(1, 1), digest(four)).title).toBe("1 change went live, 1 job failed");
  });

  it.each<[string, DigestLine[], string]>([
    ["one thing", [ownLine("a")], "Sazed did 1 thing on its own"],
    ["several", four, "Sazed did 4 things on its own"],
    ["several, one failed", fourOneFailed, "Sazed did 4 things on its own, 1 failed"],
  ])("says what Sazed did when nothing else was missed: %s", (_name, own, title) => {
    expect(missedLine(briefOf(), digest(own))).toMatchObject({ title, any: true });
  });

  it("counts a failed line so the icon takes the failed colour", () => {
    expect(missedLine(briefOf(), digest(four)).failed).toBe(0);
    expect(missedLine(briefOf(), digest(fourOneFailed)).failed).toBeGreaterThan(0);
    expect(missedLine(briefOf(1), digest(fourOneFailed)).failed).toBeGreaterThan(0);
  });

  it("says nothing is new once every line is marked, and can still be opened", () => {
    const marked = digest([ownLine("a", { verdict: "fine" })]);

    expect(missedLine(briefOf(), marked)).toMatchObject({ title: "Nothing new", failed: 0, any: true });
  });
});

describe("missedSince", () => {
  const second = (own: Digest | null, changes = 0, marked = true) => missedSince(briefOf(changes), own, SINCE, marked, NOW);
  const older = ownLine("old", { at: iso(8) });

  it("says since you last looked when everything counted happened since then", () => {
    expect(second(digest(four))).toBe("Since you last looked, today at 09:00");
    expect(second(digest(four), 0, false)).toBe("In the last 24 hours");
  });

  it.each([
    ["a line is older than the last look", digest([ownLine("a"), older])],
    ["lines were left out of the list", digest([ownLine("a")], 3)],
  ])("says today and yesterday when %s", (_name, own) => {
    expect(second(own)).toBe("Today and yesterday");
    expect(second(own, 0, false)).toBe("Today and yesterday");
  });

  it("keeps the since text when changes lead the line, however old the digest is", () => {
    expect(second(digest([older]), 1)).toBe("Since you last looked, today at 09:00");
  });
});
