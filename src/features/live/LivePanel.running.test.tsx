// @vitest-environment happy-dom
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/api/live", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/api/live")>()),
  getLive: vi.fn(),
}));
vi.mock("@/api/client", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/api/client")>()),
  apiFetch: vi.fn(),
}));
vi.mock("@/api/sessions", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/api/sessions")>()),
  getSession: vi.fn(),
}));
vi.mock("@/api/activity", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/api/activity")>()),
  streamActivity: vi.fn(() => new Promise(() => undefined)),
}));
vi.mock("@ricky0123/vad-web", () => ({ MicVAD: { new: vi.fn() } }));

import { ApiError, apiFetch } from "@/api/client";
import { getLive, type LivePayload } from "@/api/live";
import { getSession, type SessionDetail, type SessionStep } from "@/api/sessions";
import { useNavStore } from "@/store/navStore";

import { RECIPES, TIDE, computer, done, need, on, openUnit, payload, secondsAgo, toMerge } from "./liveFixtures";
import { button, frame, mountNow, panelText, panelTitle, tap } from "./nowHarness";
import {
  VIEWPORTS,
  advance,
  byText,
  headings,
  images,
  inOrder,
  installHarness,
  mount,
  one,
  pill,
  press,
  rowOf,
  serve,
  tappable,
  text,
  type Viewport,
} from "./liveHarness";

const TRAIL = "Trail map runner setup";
const RECIPE = "Recipe app handoff";
const ATLAS = "Seed catalogue sorter";

const EMPTY = "No open sessions";
const SILENT_LINE = "No word from the PC for 47m. It may be asleep or off. This is what it last said.";
const silentPc = () => computer({ heard_at: secondsAgo(47 * 60) });

const step = (n: number, textOf: string, over: Partial<SessionStep> = {}): SessionStep => ({
  ts: n,
  at: secondsAgo(600 - n * 60),
  seq: n,
  kind: "tool",
  tool: null,
  target: null,
  text: textOf,
  error: false,
  ...over,
});

const agent = (agent_id: string | null, steps: SessionStep[]) => ({
  agent_id,
  agent_type: agent_id && "review-deep",
  state: "running",
  first_at: null,
  last_at: null,
  steps,
});

const detail = (...agents: ReturnType<typeof agent>[]) => ({ agents }) as unknown as SessionDetail;

const open = async (title: string) => {
  press(tappable(one(title))!);
  await advance(0);
};

describe.each(VIEWPORTS)("Running now on a %s", (viewport: Viewport) => {
  installHarness(viewport);

  beforeEach(() => {
    vi.mocked(getSession).mockReset();
    vi.mocked(getSession).mockResolvedValue(detail(agent(null, [])));
    vi.mocked(apiFetch).mockReset();
  });

  it("orders needs you, then working with a stuck one first, then idle, and keeps the feed's order in each", async () => {
    const units = [
      openUnit({ id: "a", title: "Idle one", state: "your_turn" }),
      openUnit({ id: "b", title: "Working one" }),
      openUnit({ id: "c", title: "Waiting one", state: "needs_you" }),
      openUnit({ id: "d", title: "Stuck one", last_step_at: secondsAgo(3 * 3600) }),
      openUnit({ id: "e", title: "Waiting two", state: "needs_you" }),
      openUnit({ id: "f", title: "Working two", kind: "job", computer: null }),
    ];
    serve(payload({ open: units }));
    await mount();
    const shown = ["Waiting one", "Waiting two", "Stuck one", "Working one", "Working two", "Idle one"].map((t) => one(t));
    expect(inOrder(...shown)).toBe(true);
  });

  it.each([
    [["needs_you", "needs_you", "working"], "2 need you"],
    [["needs_you", "working"], "1 needs you"],
    [["working", "working", "your_turn"], "2 working"],
    [["your_turn"], null],
  ] as const)("sums up %j beside the heading", async (states, words) => {
    serve(payload({ open: states.map((state, i) => openUnit({ id: `u${i}`, title: `Session ${i}`, state })) }));
    await mount();
    expect(headings()).toContain("Running now");
    const summary = byText(/^\d+ (working|needs? you)$/).map((el) => el.textContent);
    expect(summary).toEqual(words ? [words] : []);
  });

  it("words each state's row, and lets only the name that needs you wrap", async () => {
    const titles = [TRAIL, ATLAS, RECIPE, "Weekend menu planner"];
    serve(
      payload({
        open: [
          openUnit({ id: "a", title: TRAIL, state: "needs_you", since: secondsAgo(240), asks: "Wants your OK to go on" }),
          openUnit({ id: "b", title: ATLAS }),
          openUnit({ id: "c", title: RECIPE, state: "your_turn", since: secondsAgo(19620), doing: "Step 4 of 4: Rewrite the notes", last_step_at: secondsAgo(19620) }),
          openUnit({ id: "d", title: "Weekend menu planner", state: "your_turn", doing: null }),
        ],
      }),
    );
    await mount();
    const [needs, working, idle, finished] = titles.map((t) => rowOf(t, titles));
    expect(needs.textContent).toContain("Wants your OK to go on");
    expect(needs.textContent).toMatch(/Needs you\s*4m/);
    expect(working.textContent).toContain("Step 2 of 7: Try it");
    expect(working.textContent).toMatch(/Working\s*12m/);
    expect(idle.textContent).toContain("Last on: Rewrite the notes");
    expect(idle.textContent).toMatch(/Idle\s*5h 27m/);
    expect(idle.textContent).not.toContain("May be stuck");
    expect(finished.textContent).toContain("Finished its turn");
    expect(one(TRAIL).className).not.toContain("truncate");
    expect(one(ATLAS).className).toContain("truncate");
    expect(images(working)).toContain("18 steps in the last 5 minutes");
    expect(images(needs)).not.toContain("18 steps in the last 5 minutes");
    expect(images(idle)).not.toContain("18 steps in the last 5 minutes");
  });

  it.each([
    [14, "Step 2 of 7: Try it", "Working"],
    [16, "No new step for 16m", "Working"],
    [119, "No new step for 1h 59m", "Working"],
    [121, "May be stuck", "No steps"],
  ])("after %i minutes without a step says %j", async (minutes, line, word) => {
    serve(payload({ open: [openUnit({ since: secondsAgo(3 * 3600), last_step_at: secondsAgo(minutes * 60) }), openUnit({ id: "u2", title: RECIPE })] }));
    await mount();
    const row = rowOf(TRAIL, [TRAIL, RECIPE]);
    expect(row.textContent).toContain(line);
    expect(row.textContent).toContain(word);
    if (word === "No steps") {
      expect(row.textContent).toMatch(/No steps\s*2h 1m/);
      expect(row.textContent).not.toContain("Working");
      expect(images(row)).not.toContain("18 steps in the last 5 minutes");
    }
  });

  it("counts the helpers that are working", async () => {
    const helper = { name: "review-deep", since: secondsAgo(180) };
    const titles = [TRAIL, ATLAS, RECIPE];
    serve(
      payload({
        open: [
          openUnit({ id: "a", title: TRAIL, helpers: [helper, { ...helper, name: "web-fetch" }] }),
          openUnit({ id: "b", title: ATLAS, helpers: [helper] }),
          openUnit({ id: "c", title: RECIPE }),
        ],
      }),
    );
    await mount();
    expect(rowOf(TRAIL, titles).textContent).toContain("2 helpers working");
    expect(rowOf(ATLAS, titles).textContent).toContain("1 helper working");
    expect(rowOf(RECIPE, titles).textContent).not.toContain("helper");
  });

  const idle = (n: number) => Array.from({ length: n }, (_, i) => openUnit({ id: `i${i}`, title: `Idle session ${i + 1}`, state: "your_turn" }));

  it("shows four idle sessions in full", async () => {
    serve(payload({ open: idle(4) }));
    await mount();
    expect(byText(/^Idle session \d$/)).toHaveLength(4);
    expect(text()).not.toMatch(/\d more/);
  });

  it("folds more than four idle sessions to three until the fold is pressed", async () => {
    serve(payload({ open: idle(5) }));
    await mount();
    expect(byText(/^Idle session \d$/).map((el) => el.textContent)).toEqual(["Idle session 1", "Idle session 2", "Idle session 3"]);
    press(one("2 more"));
    expect(byText(/^Idle session \d$/)).toHaveLength(5);
  });

  it("says a computer is silent only after 60 seconds", async () => {
    serve(payload({ open: [openUnit()], computers: [computer({ heard_at: secondsAgo(59) })] }));
    await mount();
    expect(text()).not.toContain("No word from");
    expect(pill().textContent).toContain("live");
  });

  it("says so for a computer silent for 61 seconds, in a line and on the pill", async () => {
    serve(payload({ open: [openUnit()], computers: [computer({ heard_at: secondsAgo(61) })] }));
    await mount();
    expect(text()).toContain("No word from the PC for 1m.");
    expect(pill().textContent).toContain("PC silent");
  });

  it("gives a silent computer's rows in the past tense, and leaves jobs as they are", async () => {
    const titles = [TRAIL, ATLAS, RECIPE, "Compare note tools"];
    serve(
      payload({
        computers: [silentPc()],
        open: [
          openUnit({ id: "a", title: TRAIL, state: "needs_you", asks: "Wants your OK to go on" }),
          openUnit({ id: "b", title: ATLAS, last_step_at: secondsAgo(3 * 3600), helpers: [{ name: "review-deep", since: secondsAgo(180) }] }),
          openUnit({ id: "c", title: RECIPE, state: "your_turn" }),
          openUnit({ id: "j", kind: "job", title: "Compare note tools", computer: null }),
        ],
      }),
    );
    await mount();
    expect(text()).toContain(SILENT_LINE);
    const [needs, working, idleRow, job] = titles.map((t) => rowOf(t, titles));
    expect(needs.textContent).toContain("Needed you");
    expect(needs.textContent).toContain("It was waiting for you");
    expect(one(TRAIL).className).toContain("truncate");
    expect(working.textContent).toContain("Was working");
    expect(idleRow.textContent).toContain("Was idle");
    for (const row of [needs, working, idleRow]) {
      expect(row.textContent).not.toMatch(/Needs you|Working|Idle|12m|helper|May be stuck|No steps/);
      expect(images(row)).not.toContain("18 steps in the last 5 minutes");
    }
    expect(job.textContent).toMatch(/Working\s*12m/);
    expect(byText("1 needs you")).toHaveLength(0);
    expect(byText("1 working")).toHaveLength(1);
  });

  const LIVE = [
    openUnit({ id: "w", title: "Live working", computer: null }),
    openUnit({ id: "n", title: "Live waiting", state: "needs_you", computer: "Laptop" }),
  ];
  const both = () => [silentPc(), computer({ name: "Laptop" })];

  it("puts a silent computer that had a waiting session under the live waiting rows", async () => {
    serve(payload({ computers: both(), open: [...LIVE, openUnit({ id: "a", title: TRAIL, state: "needs_you" })] }));
    await mount();
    expect(inOrder(one("Live waiting"), one(SILENT_LINE), one(TRAIL), one("Live working"))).toBe(true);
  });

  it("puts a silent computer with nothing waiting under every live row", async () => {
    serve(payload({ computers: both(), open: [openUnit({ id: "a", title: TRAIL }), ...LIVE] }));
    await mount();
    expect(inOrder(one("Live waiting"), one("Live working"), one(SILENT_LINE), one(TRAIL))).toBe(true);
  });

  it.each([
    [[computer()], "No open sessions and no jobs running. The PC reported 3s ago."],
    [[], "No open sessions and no jobs running."],
  ])("says nothing is open, and when %j last reported", async (computers, words) => {
    serve(payload({ computers }));
    await mount();
    expect(one(/^No open sessions/).textContent?.trim()).toBe(words);
  });

  it("does not claim nothing is open while the only computer is silent", async () => {
    serve(payload({ computers: [silentPc()] }));
    await mount();
    expect(text()).toContain(SILENT_LINE);
    expect(text()).not.toContain(EMPTY);
  });

  it.each(["command", "open_sessions"])("does not claim nothing is open when %s failed to load", async (source) => {
    serve(payload({ degraded: [source] }));
    await mount();
    expect(headings()).toContain("Running now");
    expect(text()).toContain("Couldn't load");
    expect(text()).not.toContain("open_sessions");
    expect(text()).not.toContain(EMPTY);
  });

  const serveOlderSazed = async (over: Partial<LivePayload>) => {
    const actual = await vi.importActual<typeof import("@/api/live")>("@/api/live");
    vi.mocked(getLive).mockImplementation(actual.getLive);
    const older: Record<string, unknown> = { ...payload(over), running: [], paused_sessions: 2 };
    delete older.open;
    delete older.computers;
    vi.mocked(apiFetch).mockResolvedValue(older as unknown as LivePayload);
  };

  it("says it couldn't load which sessions are open for a Sazed that sends no open or computers", async () => {
    await serveOlderSazed({ recent: [done()] });
    await mount();
    expect(text()).toContain("Couldn't load which sessions are open.");
    expect(text()).not.toContain(EMPTY);
    expect(text()).toContain("Backfill the digest");
  });

  it("keeps a session's question in the top box for a Sazed that sends no open", async () => {
    await serveOlderSazed({ needs_you: [need({ title: "Which branch should I use?" })] });
    await mount();
    expect(text()).toContain("Which branch should I use?");
  });

  it("opens a session on its main-thread steps, oldest first with the earlier ones folded, and closes it again", async () => {
    const main = [1, 2, 3, 4, 5, 6, 7].map((n) => step(n, `Main step ${n}`, { error: n === 6 }));
    vi.mocked(getSession).mockResolvedValue(detail(agent("a1", [step(9, "Helper step")]), agent(null, main)));
    serve(payload({ open: [openUnit({ id: "s-trail", helpers: [{ name: "review-deep", since: secondsAgo(180) }] })] }));
    await mount();
    expect(getSession).not.toHaveBeenCalled();
    const row = () => tappable(one(TRAIL))!;
    expect(row().getAttribute("aria-expanded")).toBe("false");
    await open(TRAIL);
    expect(row().getAttribute("aria-expanded")).toBe("true");
    expect(getSession).toHaveBeenCalledWith("s-trail");
    expect(headings()).toContain("Last steps");
    expect(byText(/^Main step \d/).map((el) => el.textContent)).toEqual(["Main step 3", "Main step 4", "Main step 5", "Main step 6Didn't work", "Main step 7"]);
    expect(one("2 earlier steps")).toBeTruthy();
    expect(one("1 didn't work")).toBeTruthy();
    expect(one("Main step 6Didn't work").classList.contains("text-err")).toBe(true);
    expect(one("Main step 7").closest("li")!.textContent).toContain("now");
    expect(text()).not.toContain("Helper step");
    expect(text()).toContain("Helper: review-deep");
    expect(text()).not.toMatch(/Carry on|See the request/);
    await open(TRAIL);
    expect(text()).not.toContain("Main step");
  });

  it("shows a waiting session's whole question, what came before it and where to answer", async () => {
    const asks = "Should the old rows move now, or should both be kept for a week to be safe?";
    vi.mocked(getSession).mockResolvedValue(detail(agent(null, [step(1, "Ran a command")])));
    serve(payload({ open: [openUnit({ state: "needs_you", asks })] }));
    await mount();
    await open(TRAIL);
    expect(byText(asks)).toHaveLength(2);
    expect(headings()).toContain("Before this");
    expect(text()).toContain("See the request and answer it on the PC, or in the Claude app on your phone if Remote Control is on.");
  });

  it.each([
    ["PC", [computer()], "Carry on on the PC, or in the Claude app on your phone if Remote Control is on."],
    [null, [computer()], "Carry on on the computer it runs on, or in the Claude app on your phone if Remote Control is on."],
    ["PC", [silentPc()], "Wake the PC first, then carry on there."],
  ])("says where to carry on for an idle session on %s", async (name, computers, words) => {
    serve(payload({ computers, open: [openUnit({ state: "your_turn", computer: name })] }));
    await mount();
    await open(TRAIL);
    expect(text()).toContain(words);
  });

  it.each([
    ["Sazed has no hooks for the session", () => Promise.reject(new ApiError("not found", 404))],
    ["the main thread has none", () => Promise.resolve(detail())],
  ])("says there are no steps yet when %s", async (_name, answer) => {
    vi.mocked(getSession).mockImplementation(answer);
    serve(payload({ open: [openUnit()] }));
    await mount();
    await open(TRAIL);
    expect(text()).toContain("No steps yet");
    expect(text()).not.toContain("Couldn't load its steps");
    expect(byText("Try again")).toHaveLength(0);
  });

  it("says it couldn't load the steps after any other failure, and tries again", async () => {
    vi.mocked(getSession).mockRejectedValueOnce(new ApiError("down", 503)).mockResolvedValue(detail(agent(null, [step(1, "Ran a command")])));
    serve(payload({ open: [openUnit()] }));
    await mount();
    await open(TRAIL);
    expect(text()).toContain("Couldn't load its steps");
    expect(text()).not.toContain("No steps yet");
    press(one("Try again"));
    await advance(0);
    expect(text()).toContain("Ran a command");
    expect(text()).not.toContain("Couldn't load its steps");
  });

  it("opens a job's row on the job", async () => {
    serve(payload({ open: [openUnit({ kind: "job", id: "j-5", title: "Compare note tools", computer: null })] }));
    await mount();
    await open("Compare note tools");
    const nav = useNavStore.getState();
    expect(nav.hub).toBe("agents");
    expect(nav.open["agents:runs"]).toEqual({ kind: "job", id: "j-5" });
    expect(getSession).not.toHaveBeenCalled();
  });

  const TEN_MINUTES = 10 * 60_000;

  it("keeps a computer heard just before the payload current, however long the next payload takes", async () => {
    const titles = [TRAIL, ATLAS, RECIPE];
    const first = payload({
      computers: [computer(), computer({ name: "Laptop", heard_at: secondsAgo(47 * 60) })],
      open: [
        openUnit({ id: "a", title: TRAIL, state: "needs_you", asks: "Wants your OK to go on" }),
        openUnit({ id: "b", title: ATLAS }),
        openUnit({ id: "c", title: RECIPE, state: "your_turn", computer: "Laptop" }),
      ],
    });
    serve(first, new Error("down"));
    await mount();
    await advance(TEN_MINUTES);
    expect(text()).not.toContain("No word from the PC");
    const [needs, working] = titles.map((t) => rowOf(t, titles));
    expect(needs.textContent).toContain("Needs you");
    expect(needs.textContent).not.toContain("Needed you");
    expect(working.textContent).toMatch(/Working\s*22m/);
    expect(working.textContent).not.toContain("Was working");
    expect(byText("1 needs you")).toHaveLength(1);
    expect(text()).toContain("No word from the Laptop for 57m.");
  });

  it("does not call a computer silent on the line or the pill because the clock passed 60 seconds", async () => {
    serve(payload({ open: [openUnit()], computers: [computer({ heard_at: secondsAgo(58) })] }));
    await mount();
    await advance(4000);
    expect(getLive).toHaveBeenCalledTimes(1);
    expect(text()).not.toContain("No word from");
    expect(text()).not.toContain("Was working");
    expect(pill().textContent?.trim()).toBe("live");
  });

  it.each([
    ["10 minutes", 10 * 60, /No new step|May be stuck|No steps/],
    ["1h 55m", 115 * 60, /May be stuck|No steps/],
  ])("does not age a row last stepping %s before the payload into a worse claim", async (_name, seconds, claim) => {
    const job = openUnit({ kind: "job", id: "j-5", title: "Compare note tools", computer: null, last_step_at: secondsAgo(seconds) });
    serve(payload({ computers: [], open: [job] }), new Error("down"));
    await mount();
    await advance(TEN_MINUTES);
    expect(text()).not.toMatch(claim);
    expect(text()).toMatch(/Working\s*22m/);
  });

  const stalePc = () => computer({ heard_at: secondsAgo(47 * 60) });

  it.each([
    ["first", () => [computer(), stalePc()]],
    ["last", () => [stalePc(), computer()]],
  ])("takes the newest report of a name when it comes %s", async (_name, computers) => {
    serve(payload({ computers: computers(), open: [openUnit({ id: "a", title: TRAIL }), openUnit({ id: "b", title: ATLAS, state: "needs_you" })] }));
    await mount();
    expect(text()).not.toContain("No word from");
    expect(byText(TRAIL)).toHaveLength(1);
    expect(byText(ATLAS)).toHaveLength(1);
    expect(rowOf(TRAIL, [TRAIL, ATLAS]).textContent).toMatch(/Working\s*12m/);
    expect(rowOf(ATLAS, [TRAIL, ATLAS]).textContent).toContain("Needs you");
    expect(pill().textContent?.trim()).toBe("live");
  });

  it("draws a silent computer once when two of its name are both silent", async () => {
    serve(
      payload({
        computers: [stalePc(), computer({ heard_at: secondsAgo(3 * 3600) })],
        open: [openUnit({ id: "a", title: TRAIL, state: "needs_you" }), openUnit({ id: "b", title: ATLAS })],
      }),
    );
    await mount();
    expect(byText(/^No word from the PC/).map((el) => el.textContent)).toEqual([SILENT_LINE]);
    expect(byText(TRAIL)).toHaveLength(1);
    expect(byText(ATLAS)).toHaveLength(1);
  });

  it("says nothing is open from the newest report of a name alone", async () => {
    serve(payload({ computers: [computer(), stalePc()] }));
    await mount();
    expect(text()).not.toContain("No word from");
    expect(byText(/^No open sessions/).map((el) => el.textContent?.trim())).toEqual(["No open sessions and no jobs running. The PC reported 3s ago."]);
  });

  const expanded = () => tappable(one(TRAIL))!.getAttribute("aria-expanded");

  const openThenPoll = async (next: LivePayload, first: LivePayload = payload({ open: [openUnit()] })) => {
    serve(first, next);
    await mount();
    await open(TRAIL);
    expect(expanded()).toBe("true");
    await advance(5000);
  };

  it.each([
    ["working", "needs_you", "Needs you"],
    ["needs_you", "your_turn", "Idle"],
  ] as const)("keeps an opened row open when it goes from %s to %s", async (from, to, word) => {
    vi.mocked(getSession).mockResolvedValue(detail(agent(null, [step(1, "Ran a command")])));
    await openThenPoll(payload({ open: [openUnit({ state: to })] }), payload({ open: [openUnit({ state: from })] }));
    expect(tappable(one(TRAIL))!.textContent).toContain(word);
    expect(expanded()).toBe("true");
    expect(text()).toContain("Ran a command");
  });

  it("keeps an opened row open when its computer goes silent", async () => {
    vi.mocked(getSession).mockResolvedValue(detail(agent(null, [step(1, "Ran a command")])));
    await openThenPoll(payload({ computers: [silentPc()], open: [openUnit()] }));
    expect(tappable(one(TRAIL))!.textContent).toContain("Was working");
    expect(expanded()).toBe("true");
    expect(text()).toContain("Ran a command");
  });

  it("fetches an opened row's steps again when its last step moves, and only then", async () => {
    vi.mocked(getSession)
      .mockResolvedValueOnce(detail(agent(null, [step(1, "Ran a command")])))
      .mockResolvedValue(detail(agent(null, [step(1, "Ran a command"), step(2, "Edited a file")])));
    const same = payload({ open: [openUnit({ last_step_at: secondsAgo(60) })] });
    serve(same, same, payload({ open: [openUnit({ last_step_at: secondsAgo(2) })] }));
    await mount();
    await open(TRAIL);
    await advance(5000);
    expect(getSession).toHaveBeenCalledTimes(1);
    await advance(5000);
    expect(getSession).toHaveBeenCalledTimes(2);
    expect(text()).toContain("Edited a file");
  });

  it("keeps the old steps on screen when fetching them again fails", async () => {
    vi.mocked(getSession)
      .mockResolvedValueOnce(detail(agent(null, [step(1, "Ran a command")])))
      .mockRejectedValue(new ApiError("down", 503));
    await openThenPoll(payload({ open: [openUnit({ last_step_at: secondsAgo(2) })] }), payload({ open: [openUnit({ last_step_at: secondsAgo(60) })] }));
    expect(getSession).toHaveBeenCalledTimes(2);
    expect(text()).toContain("Ran a command");
  });

  it("lists no helpers in an opened row on a silent computer", async () => {
    serve(payload({ computers: [silentPc()], open: [openUnit({ helpers: [{ name: "review-deep", since: secondsAgo(180) }] })] }));
    await mount();
    await open(TRAIL);
    expect(expanded()).toBe("true");
    expect(text()).not.toContain("review-deep");
  });

  it.each(["dispatch", "automation"] as const)("does not open a %s row", async (kind) => {
    serve(payload({ open: [openUnit({ kind, title: "Daily scout", computer: null, last_step_at: null })] }));
    await mount();
    expect(tappable(one("Daily scout"))).toBeNull();
    press(one("Daily scout"));
    expect(useNavStore.getState().hub).toBe("home");
    expect(getSession).not.toHaveBeenCalled();
  });
});

describe.each(VIEWPORTS)("running work on the Now map on a %s", (viewport: Viewport) => {
  installHarness(viewport);

  const PROJECTS = [RECIPES, TIDE];
  const TITLES = ["Recipe box", "Tide clock"];
  const merge = toMerge("m1", "Sort the suppers", on("recipes", "dishes"));
  const QUESTION = "Which of the two shelves should the seed list go on first?";
  const asking = (over = {}) =>
    openUnit({ id: "a", title: "Seed list sorter", state: "needs_you", asks: QUESTION, project: "tide", ...over });

  beforeEach(() => {
    vi.mocked(getSession).mockResolvedValue(detail(agent(null, [step(1, "Read the drawing")])));
  });

  it("counts nothing on a silent computer as working or stopped, and says so", async () => {
    const studio = computer({ name: "Studio", heard_at: secondsAgo(2) });
    const open = [
      asking(),
      openUnit({ id: "b", title: "Harbor runner setup", project: "recipes" }),
      openUnit({ id: "c", title: "Hallway screen setup", project: "recipes", computer: "Studio" }),
    ];
    serve(payload({ projects: PROJECTS, needs_you: [merge], open, computers: [silentPc(), studio] }));
    await mountNow();
    expect(text()).toContain(SILENT_LINE);
    expect(pill().textContent).toContain("PC silent");
    expect(one("1 waits for you")).toBeTruthy();
    expect(one("1 working, 2 not heard from")).toBeTruthy();
    expect(text()).not.toContain("Answer first");
    expect(frame("Recipe box", TITLES).textContent).toContain("Was working");
    expect(frame("Tide clock", TITLES).textContent).toContain("Needed you");
    expect(frame("Tide clock", TITLES).textContent).not.toMatch(/\d+ waits?/);
  });

  it("counts an asking session in its project and at the top, and opens it from Answer first", async () => {
    serve(payload({ projects: PROJECTS, needs_you: [merge], open: [asking()] }));
    await mountNow();
    expect(one("2 wait for you")).toBeTruthy();
    expect(frame("Tide clock", TITLES).textContent).toContain("1 waits");
    await tap(button(/^Answer first: Which of the two shelves/));
    expect(panelTitle()).toBe("Seed list sorter");
    expect(panelText()).toContain(QUESTION);
    expect(panelText()).toContain("Read the drawing");
  });

  it("opens a running session from its row, with its last steps", async () => {
    serve(payload({ projects: PROJECTS, needs_you: [merge], open: [openUnit({ title: TRAIL, project: "recipes" })] }));
    await mountNow();
    expect(frame("Recipe box", TITLES).textContent).toContain("Step 2 of 7: Try it");
    await tap(tappable(one(TRAIL)) as HTMLElement);
    expect(panelTitle()).toBe(TRAIL);
    expect(panelText()).toContain("Read the drawing");
  });

  it("opens a running job from its row", async () => {
    serve(payload({ projects: PROJECTS, open: [openUnit({ kind: "job", id: "j-5", title: "Tidy the digest", project: "tide", computer: null })] }));
    await mountNow();
    expect(one("1 working")).toBeTruthy();
    await tap(tappable(one("Tidy the digest")) as HTMLElement);
    expect(useNavStore.getState().sheet["work:now"]).toEqual({ kind: "job", id: "j-5" });
  });

  it("keeps an idle session out of the boxes, under Idle sessions", async () => {
    const idle = openUnit({ title: ATLAS, state: "your_turn", project: "tide" });
    serve(payload({ projects: PROJECTS, needs_you: [merge], open: [idle] }));
    await mountNow();
    expect(text()).toMatch(/Nothing going on in\s*Tide clock/);
    expect(text()).not.toContain(ATLAS);
    await tap(button(/^Idle sessions/));
    expect(one(ATLAS)).toBeTruthy();
  });
});

describe.each(VIEWPORTS)("a session's plan and trail on a %s", (viewport: Viewport) => {
  installHarness(viewport);

  const PLAN = [
    { title: "Read the old screen", status: "completed" as const, began_at: secondsAgo(540) },
    { title: "Draw the layout", status: "completed" as const, began_at: secondsAgo(480) },
    { title: "Wire the buttons", status: "in_progress" as const, began_at: secondsAgo(420) },
    { title: "Write the tests", status: "pending" as const },
    { title: "Open the pull request", status: "pending" as const, began_at: null },
  ];
  const RUNS: [string, number, number][] = [
    ["Read", 3, 0],
    ["Edit", 2, 0],
    ["Bash", 2, 0],
  ];
  const PULSE = "18 steps in the last 5 minutes";
  const QUESTION = "Should the old rows move now, or should both be kept?";
  const DOING = "Step 3 of 5: Wire the buttons to the new save path, then check it";
  const titles = [TRAIL, RECIPE];
  const other = openUnit({ id: "u2", title: RECIPE, state: "your_turn" });
  const rowFor = async (over: Parameters<typeof openUnit>[0], computers = [computer()]) => {
    serve(payload({ computers, open: [openUnit(over), other] }));
    await mount();
    return rowOf(TRAIL, titles);
  };
  const drawnSteps = (row: Element) => images(row).filter((name) => name !== PULSE && /step/i.test(name ?? ""));

  it("shows how far a plan is before the current part's title, with the plan's line and the pulse", async () => {
    const row = await rowFor({ plan: PLAN, trail: RUNS, doing: "Step 3 of 5: Old words" });
    expect(row.textContent).toMatch(/3\/5\s*Wire the buttons/);
    expect(row.textContent).not.toContain("Step 3 of 5");
    expect(row.textContent).not.toContain("Old words");
    expect(drawnSteps(row)).toEqual(["Step 3 of 5"]);
    expect(images(row)).toContain(PULSE);
  });

  it.each([
    ["working", "Step 2 of 7: Try it"],
    ["needs_you", "Wants your OK to go on"],
  ] as const)("draws the trail under a %s row with no plan", async (state, words) => {
    const row = await rowFor({ state, asks: "Wants your OK to go on", trail: RUNS });
    expect(row.textContent).toContain(words);
    expect(row.textContent).not.toMatch(/\d\/\d/);
    expect(drawnSteps(row)).toEqual(["7 steps"]);
  });

  it.each([
    ["neither key", {}],
    ["both null", { plan: null, trail: null }],
    ["both empty", { plan: [], trail: [] }],
  ])("keeps today's row when it has %s", async (_name, over) => {
    const row = await rowFor(over);
    expect(row.textContent).toContain("Step 2 of 7: Try it");
    expect(row.textContent).not.toMatch(/\d\/\d/);
    expect(drawnSteps(row)).toEqual([]);
  });

  it("falls back to the trail once every part is completed", async () => {
    const row = await rowFor({ plan: PLAN.map((p) => ({ ...p, status: "completed" as const })), trail: RUNS });
    expect(row.textContent).not.toMatch(/\d\/\d/);
    expect(drawnSteps(row)).toEqual(["7 steps"]);
  });

  it.each([
    ["an idle", { state: "your_turn" as const }, [computer()]],
    ["a lost", {}, [silentPc()]],
  ])("draws neither plan nor trail on %s row", async (_name, over, computers) => {
    const row = await rowFor({ ...over, plan: PLAN, trail: RUNS }, computers);
    expect(row.textContent).not.toMatch(/\d\/\d/);
    expect(drawnSteps(row)).toEqual([]);
  });

  const main = [1, 2, 3, 4, 5].map((n) => step(n, `Main step ${n}`));
  const openRow = async (over: Parameters<typeof openUnit>[0]) => {
    vi.mocked(getSession).mockReset();
    vi.mocked(getSession).mockResolvedValue({ ...detail(agent(null, main)), plan: over?.plan, main_steps: main.length } as SessionDetail);
    serve(payload({ open: [openUnit(over)] }));
    await mount();
    await open(TRAIL);
  };

  it("names the coming parts in an opened row, shows the current part's steps and drops the repeated line", async () => {
    await openRow({ plan: PLAN, doing: DOING });
    for (const p of PLAN) expect(text()).toContain(p.title);
    expect(byText(/^Main step \d$/).map((el) => el.textContent)).toEqual(["Main step 3", "Main step 4", "Main step 5"]);
    expect(text()).not.toContain(DOING);
    expect(images(document.body)).toContain("In flight");
    expect(images(document.body)).not.toContain("Needs you");
  });

  it("marks the current part as waiting for you when the session asks", async () => {
    await openRow({ plan: PLAN, state: "needs_you", asks: QUESTION });
    expect(text()).toContain("Write the tests");
    expect(images(document.body)).toContain("Needs you");
    expect(images(document.body)).not.toContain("In flight");
  });

  it("keeps the line about what it is doing when no plan is drawn", async () => {
    await openRow({ doing: DOING });
    expect(text()).toContain(DOING.replace("Step 3 of 5: ", ""));
    expect(text()).not.toContain("Write the tests");
  });

  it("says in words that the steps on each row failed to load", async () => {
    serve(payload({ degraded: ["trails"] }));
    await mount();
    expect(text()).toContain("Couldn't load the steps on each row.");
  });

  it("says the same on the Now map", async () => {
    serve(payload({ degraded: ["trails"] }));
    await mountNow();
    expect(text()).toContain("the steps on each row");
  });
});
