// @vitest-environment happy-dom
import { act } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/api/live", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/api/live")>()),
  getLive: vi.fn(),
}));
vi.mock("@/api/sessions", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/api/sessions")>()),
  getSession: vi.fn(() => new Promise(() => undefined)),
}));
vi.mock("@/api/activity", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/api/activity")>()),
  streamActivity: vi.fn(),
}));
vi.mock("@ricky0123/vad-web", () => ({ MicVAD: { new: vi.fn() } }));

import { streamActivity, type StreamHandlers } from "@/api/activity";
import { getLive } from "@/api/live";

import { RECIPES, TIDE, computer, done, on, openUnit, payload, secondsAgo, toMerge, toRead } from "./liveFixtures";
import { advance, installHarness, mount, one, pill, press, rowOf, serve, tappable, text } from "./liveHarness";
import { button, mountNow, numbersIn, panel, panelText, panelTitle, partBox, row, tap } from "./nowHarness";

installHarness("phone");

interface Conn {
  handlers: StreamHandlers & { onSessions?: (ids: string[]) => void };
  drop: () => void;
}

const conns: Conn[] = [];
const last = () => conns[conns.length - 1];

beforeEach(() => {
  conns.length = 0;
  vi.mocked(streamActivity).mockImplementation(
    (_after, handlers, signal) =>
      new Promise<void>((resolve, reject) => {
        signal.addEventListener("abort", () => reject(new Error("aborted")));
        conns.push({ handlers, drop: resolve });
      }),
  );
});

async function hear(fn: () => void) {
  await act(async () => {
    fn();
    await vi.advanceTimersByTimeAsync(0);
  });
}

const calls = () => vi.mocked(getLive).mock.calls.length;

function hide(hidden: boolean) {
  vi.spyOn(document, "hidden", "get").mockReturnValue(hidden);
  act(() => void document.dispatchEvent(new Event("visibilitychange")));
}

describe("LivePanel polling", () => {
  it("loads the feed on mount and again every 5 seconds", async () => {
    serve(payload());
    await mount();
    expect(calls()).toBe(1);
    await advance(4999);
    expect(calls()).toBe(1);
    await advance(1);
    expect(calls()).toBe(2);
    await advance(5000);
    expect(calls()).toBe(3);
  });

  it("stops polling while the document is hidden and loads again when it shows", async () => {
    serve(payload());
    await mount();
    await advance(5000);
    expect(calls()).toBe(2);
    vi.spyOn(document, "hidden", "get").mockReturnValue(true);
    await advance(30_000);
    expect(calls()).toBe(2);
    hide(false);
    expect(calls()).toBe(3);
  });
});

describe("LivePanel on a slow feed", () => {
  const answers: ((live: ReturnType<typeof payload>) => void)[] = [];
  const answer = (i: number, title: string) =>
    act(async () => {
      answers[i](payload({ recent: [done({ title })] }));
      await vi.advanceTimersByTimeAsync(0);
    });

  beforeEach(() => {
    answers.length = 0;
    vi.mocked(getLive).mockImplementation(() => new Promise((resolve) => answers.push(resolve)));
  });

  it("shows an answer that lands after the next poll was sent", async () => {
    await mount();
    await advance(5000);
    await answer(0, "First answer");
    expect(text()).toContain("First answer");
  });

  it("never replaces a newer answer with an older one", async () => {
    await mount();
    await advance(5000);
    await answer(1, "Second answer");
    await answer(0, "First answer");
    expect(text()).toContain("Second answer");
    expect(text()).not.toContain("First answer");
  });

  it("does not read old on waking, before the new answer has had its time", async () => {
    await mount();
    await answer(0, "First answer");
    hide(true);
    await advance(60_000);
    hide(false);
    await advance(1000);
    expect(pill().textContent).toContain("live");
    await advance(16_000);
    expect(pill().textContent).toContain("old");
  });

  it("does not read old after a freeze that sent no visibility event", async () => {
    await mount();
    await answer(0, "First answer");
    vi.setSystemTime(Date.now() + 60_000);
    await advance(1000);
    expect(pill().textContent).toContain("live");
  });

  it("reads how old it is once answers stop coming, and live when they resume", async () => {
    await mount();
    await answer(0, "First answer");
    await advance(15_000);
    expect(pill().textContent).toContain("live");
    await advance(1000);
    expect(pill().textContent).toContain("16s old");
    await answer(answers.length - 1, "Later answer");
    expect(pill().textContent).toContain("live");
  });
});

describe("LivePanel pill", () => {
  const retries = () => [...pill().parentElement!.querySelectorAll("button")];

  it("reads live, with no event age and nothing to retry", async () => {
    serve(payload());
    await mount();
    expect(pill().textContent?.trim()).toBe("live");
    expect(text()).not.toContain("last event");
    expect(retries()).toHaveLength(0);
  });

  it("ticks how long a row has been in its state between polls", async () => {
    serve(payload({ open: [openUnit({ since: secondsAgo(118) })] }));
    await mount();
    const row = () => tappable(one("Trail map runner setup"))!.textContent;
    expect(row()).toContain("1m");
    await advance(3000);
    expect(calls()).toBe(1);
    expect(row()).toContain("2m");
  });

  it("keeps the last payload on screen, says how old it is and offers to try again when a poll fails", async () => {
    serve(payload({ recent: [done({ title: "Backfill the digest" })] }), new Error("down"));
    await mount();
    expect(text()).toContain("Backfill the digest");
    await advance(5000);
    expect(calls()).toBe(2);
    expect(text()).toContain("Backfill the digest");
    expect(pill().textContent?.trim()).toBe("5s old");
    const again = retries();
    expect(again.map((b) => b.textContent)).toEqual(["Try again"]);
    press(again[0]);
    expect(calls()).toBe(3);
  });

  it("reads live again once a later poll succeeds", async () => {
    serve(payload(), new Error("down"), payload());
    await mount();
    await advance(5000);
    expect(pill().textContent).toContain("old");
    await advance(5000);
    expect(pill().textContent?.trim()).toBe("live");
  });

  it("names the sources that failed in words, and still reads live", async () => {
    serve(payload({ degraded: ["session_events", "held"] }));
    await mount();
    expect(pill().textContent?.trim()).toBe("live");
    expect(text()).toContain("Couldn't load session activity, held actions.");
  });

  it("says nothing about loading when degraded is empty", async () => {
    serve(payload({ degraded: [] }));
    await mount();
    expect(pill().textContent).toContain("live");
    expect(text()).not.toContain("Couldn't load");
  });

  it("keeps today's words when running work failed to load", async () => {
    serve(payload({ degraded: ["command"] }));
    await mount();
    expect(text()).toContain("Couldn't load running work and what needs you.");
  });

  const announced = () => {
    expect(pill().closest('[aria-live="off"]')).toBeNull();
    const heard = pill().cloneNode(true) as HTMLElement;
    heard.querySelectorAll('[aria-live="off"], [aria-hidden="true"]').forEach((el) => el.remove());
    return heard.textContent?.trim();
  };
  const muted = () => [...pill().querySelectorAll('[aria-live="off"]')].map((el) => el.textContent).join("");

  it.each([
    ["live", () => payload()],
    ["PC silent", () => payload({ computers: [computer({ heard_at: secondsAgo(61) })] })],
  ])("announces the pill's word %j to a screen reader", async (word, feed) => {
    serve(feed());
    await mount();
    expect(announced()).toBe(word);
  });

  it("announces that the page is old, and keeps only the ticking age quiet", async () => {
    serve(payload(), new Error("down"));
    await mount();
    await advance(5000);
    expect(muted()).toContain("5s");
    expect(announced()).toBe("old");
  });

  it("does not read live while which sessions are open failed to load", async () => {
    serve(payload({ degraded: ["open_sessions"] }));
    await mount();
    expect(pill().textContent).not.toContain("live");
  });

  it("says it couldn't load what is running when there is nothing to show", async () => {
    serve(new Error("down"), payload());
    await mount();
    expect(text()).toContain("Couldn't load what is running");
    press(one("Try again"));
    await advance(0);
    expect(text()).toContain("Running now");
  });
});

describe("the Now map between polls", () => {
  const SOUPS = toMerge("m1", "Sort the suppers", on("recipes", "dishes"));
  const LIDS = toMerge("m2", "Fade the photo", on("recipes", "dishes"));
  const GEAR = toMerge("m3", "Oil the small gear", on("tide", "dial"));
  const PLAN = toRead("p1", "Name the soups", on("tide", "dial"));
  const feed = (needs_you: (typeof SOUPS)[], open = [] as ReturnType<typeof openUnit>[]) =>
    payload({ projects: [RECIPES, TIDE], needs_you, open });
  const unit = openUnit({ title: "Harbor runner setup", project: "recipes" });

  it("says it couldn't load when there is nothing yet, and draws the map once asked again", async () => {
    serve(new Error("down"), feed([SOUPS]));
    await mountNow();
    expect(text()).toContain("Couldn't load what is running");
    expect(text()).not.toMatch(/Nothing waits|All quiet/);
    press(one("Try again"));
    await advance(0);
    expect(one("1 waits for you")).toBeTruthy();
    expect(numbersIn(partBox("Dishes"), "Dishes")).toEqual(["1"]);
  });

  it("keeps the map and the open panel when a refresh fails, says how old it is and offers again", async () => {
    serve(feed([SOUPS]), new Error("down"));
    await mountNow();
    await tap(partBox("Dishes"));
    await advance(5000);
    expect(one("1 waits for you")).toBeTruthy();
    expect(numbersIn(partBox("Dishes"), "Dishes")).toEqual(["1"]);
    expect(row("Sort the suppers")).toBeTruthy();
    expect(pill().textContent).toContain("old");
    const asked = calls();
    press(button("Try again"));
    expect(calls()).toBe(asked + 1);
  });

  it("follows a refresh in the open panel and closes it once its part has nothing", async () => {
    serve(feed([SOUPS, GEAR]), feed([SOUPS, LIDS, GEAR]), feed([GEAR]));
    await mountNow();
    await tap(partBox("Dishes"));
    expect(panelText()).not.toContain("Fade the photo");
    await advance(5000);
    expect(panelTitle()).toBe("Dishes");
    expect(row("Fade the photo")).toBeTruthy();
    expect(numbersIn(partBox("Dishes"), "Dishes")).toEqual(["2"]);
    await advance(5000);
    expect(panel()).toBeNull();
    expect(one("1 waits for you")).toBeTruthy();
  });

  it("closes a pill's list once nothing of that sort is left", async () => {
    serve(feed([SOUPS, PLAN]), feed([SOUPS]));
    await mountNow();
    await tap(button(/^1 plan to read$/));
    expect(row("Name the soups")).toBeTruthy();
    await advance(5000);
    expect(panel()).toBeNull();
  });

  it("closes a running row's panel once the session is gone", async () => {
    serve(feed([GEAR], [unit]), feed([GEAR]));
    await mountNow();
    await tap(tappable(one("Harbor runner setup")) as HTMLElement);
    expect(panelTitle()).toBe("Harbor runner setup");
    await advance(5000);
    expect(panel()).toBeNull();
  });
});

vi.mock("@/api/backlog", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/api/backlog")>()),
  getBacklogItem: vi.fn(() => new Promise(() => undefined)),
  getItemCard: vi.fn(() => new Promise(() => undefined)),
  listBacklog: vi.fn(() => Promise.resolve([])),
}));
vi.mock("@/api/projectMap", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/api/projectMap")>()),
  getProjectMap: vi.fn(),
}));

import { afterEach } from "vitest";

import { getProjectMap } from "@/api/projectMap";
import { HistorySync } from "@/nav/history";
import { viewDef } from "@/nav/hubs";
import { useNavStore } from "@/store/navStore";

import { byHand, need, toSay } from "./liveFixtures";
import { inOrder } from "./liveHarness";
import { clean, frame, openPanel } from "./nowHarness";

describe("the Now map after its first review", () => {
  const SOUPS = toMerge("m1", "Sort the suppers", on("recipes", "dishes"));
  const LIDS = toMerge("m2", "Fade the photo", on("recipes", "dishes"));
  const GEAR = toMerge("m3", "Oil the small gear", on("tide", "dial"));
  const SAY = toSay("Say which oven to use", "The oven step", on("recipes", "dishes"));
  const HELD = need({ kind: "held", title: "Restart the proxy", ref: { approval_id: "a1" } });
  const DISPATCH = need({ kind: "dispatch", title: "Fix the dispatch plan", ref: { id: "p1:t2" } });
  const JOB = need({
    kind: "job",
    act: "answer",
    title: "Merge or squash?",
    source: "Tidy the digest",
    ref: { card_id: "item:card-8", job_id: "job-8" },
  });
  const CONFIRM = need({ kind: "confirmations", title: "3 confirmations wait in chat", ref: {}, since: null, blocking: false });
  const UNKNOWN = need({ kind: "reminder" as never, title: "Water the plant", ref: {}, blocking: false });
  const TITLES = ["Recipe box", "Tide clock"];
  const feed = (over: Parameters<typeof payload>[0] = {}) => payload({ projects: [RECIPES, TIDE], ...over });
  const unit = openUnit({ id: "u7", title: "Harbor runner setup", project: "recipes" });
  const asking = openUnit({ id: "u7", title: "Harbor runner setup", project: "recipes", state: "needs_you", asks: "Which shelf?" });
  const question = need({ kind: "question", title: "Which shelf?", ref: { session_id: "u7" }, ...on("recipes", "dishes") });
  const outlined = (el: Element) => /(^| )outline-ink( |$)/.test(el.className);
  const back = () => openPanel().querySelector('[aria-label="Back"]');

  it.each([
    ["projects", "your projects"],
    ["command", "running work and what needs you"],
    ["open_sessions", "which sessions are open"],
    ["held", "held actions"],
    ["confirmations", "confirmations"],
  ])("keeps the last whole map and its panel while %s fails to load, then comes back", async (source, words) => {
    const broken = payload({ now: secondsAgo(-120), degraded: [source] });
    serve(feed({ needs_you: [SOUPS, GEAR] }), broken, feed({ needs_you: [SOUPS, LIDS, GEAR] }));
    await mountNow();
    await tap(partBox("Dishes"));
    await advance(5000);
    expect(panelTitle()).toBe("Dishes");
    expect(row("Sort the suppers")).toBeTruthy();
    expect(numbersIn(partBox("Dishes"), "Dishes")).toEqual(["1"]);
    expect(one("2 wait for you")).toBeTruthy();
    expect(text()).toContain(`Couldn't load ${words}.`);
    expect(text()).toContain("This is how it stood 2m ago.");
    expect(one("incomplete")).toBeTruthy();
    await advance(5000);
    expect(one("live")).toBeTruthy();
    expect(row("Fade the photo")).toBeTruthy();
    expect(text()).not.toContain("how it stood");
  });

  it.each(["projects", "held", "confirmations", "open_sessions"])(
    "draws what came when %s failed and nothing whole came before, never saying nothing waits",
    async (source) => {
      serve(feed({ degraded: [source] }));
      await mountNow();
      expect(text()).toContain("Couldn't load");
      expect(text()).not.toMatch(/Nothing waits|All quiet|how it stood/);
    },
  );

  it.each([[[] as string[]], [["open_sessions"]]])("counts one asking session once with %j degraded", async (degraded) => {
    serve(feed({ needs_you: [question], open: [asking], degraded }));
    await mountNow();
    expect(one("1 waits for you")).toBeTruthy();
  });

  it.each([[[unit]], [[]]])("does not count a question once its session works again or has closed", async (open) => {
    serve(feed({ needs_you: [question], open }));
    await mountNow();
    expect(one("Nothing waits for you")).toBeTruthy();
    expect(text()).not.toContain("Which shelf");
  });

  it("opens the session's panel from a question row that stays", async () => {
    serve(feed({ needs_you: [question], open: [unit], degraded: ["open_sessions"] }));
    await mountNow();
    await tap(partBox("Dishes"));
    await tap(row("Which shelf"));
    expect(panelTitle()).toBe("Harbor runner setup");
  });

  it("adds up: stopped and every pill make the number at the top and the plans", async () => {
    const hand = byHand("h1", "Hang the new apron", on("recipes", "dishes"));
    const plan = toRead("p1", "Name the soups", on("tide", "dial"));
    serve(feed({ needs_you: [HELD, DISPATCH, JOB, SOUPS, hand, SAY, CONFIRM, UNKNOWN, plan] }));
    await mountNow();
    expect(one("8 wait for you")).toBeTruthy();
    for (const pillWords of ["1 to merge", "1 by hand", "1 to say", "1 to confirm", "1 more", "1 plan to read"]) {
      expect(button(pillWords)).toBeTruthy();
    }
    await tap(button(/^(3 stopped|Answer first)/));
    for (const said of [HELD.title, DISPATCH.title, JOB.title]) expect(panelText()).toContain(said);
    expect(panelText()).not.toContain("Water the plant");
  });

  it("gives a silent computer's asking session no amber edge and does not lift its project", async () => {
    const silent = openUnit({ id: "u8", title: "Seed list sorter", project: "tide", state: "needs_you" });
    const heard = openUnit({ title: "Harbor runner setup", project: "recipes", computer: "Studio" });
    const computers = [computer({ heard_at: secondsAgo(47 * 60) }), computer({ name: "Studio" })];
    serve(feed({ open: [silent, heard], computers }));
    await mountNow();
    expect(inOrder(one("Recipe box"), one("Tide clock"))).toBe(true);
    expect(frame("Tide clock", TITLES).querySelector(".border-warn")).toBeNull();
  });

  it("starts a new trail from a press on the page and moves the outline with it", async () => {
    serve(feed({ needs_you: [SOUPS, GEAR] }));
    await mountNow();
    await tap(partBox("Dishes"));
    expect(outlined(partBox("Dishes"))).toBe(true);
    await tap(partBox("Dial"));
    expect(panelTitle()).toBe("Dial");
    expect(back()).toBeNull();
    expect(outlined(partBox("Dial"))).toBe(true);
    expect(outlined(partBox("Dishes"))).toBe(false);
  });

  it("adds to the trail from a press inside the panel", async () => {
    serve(feed({ needs_you: [SOUPS], open: [unit] }));
    await mountNow();
    await tap(button(/^Recipe box/));
    await tap(button(/^Harbor runner setup/, openPanel()));
    expect(panelTitle()).toBe("Harbor runner setup");
    await tap(back() as HTMLElement);
    expect(panelTitle()).toBe("Recipe box");
  });

  it("calls a by-hand row with no short name Things only you can do", async () => {
    const bare = byHand("h1", "Swap the hallway battery", { ...on("recipes", "dishes"), source_short: undefined });
    serve(feed({ needs_you: [bare] }));
    await mountNow();
    await tap(partBox("Dishes"));
    expect(clean(row("By hand, nobody else can"))).toContain("Things only you can do");
  });

  it("reads the slug as words for a project the list does not name", async () => {
    serve(payload({ needs_you: [toMerge("m9", "Sort the suppers", on("local-harness"))] }));
    await mountNow();
    expect(one("Local harness")).toBeTruthy();
    expect(text()).not.toContain("local-harness");
  });

  it("does not announce a session row that opens a panel as expandable", async () => {
    serve(feed({ open: [unit] }));
    await mountNow();
    const session = tappable(one("Harbor runner setup"))!;
    expect(session.hasAttribute("aria-expanded")).toBe(false);
    await tap(session as HTMLElement);
    expect(panelTitle()).toBe("Harbor runner setup");
    expect(session.hasAttribute("aria-expanded")).toBe(false);
  });

  it("keeps a card's sheet open while its card leaves the feed and the part panel under it follows", async () => {
    serve(feed({ needs_you: [SOUPS, LIDS] }), feed({ needs_you: [LIDS] }), feed({ needs_you: [GEAR] }));
    await mountNow();
    await tap(partBox("Dishes"));
    await tap(row("Sort the suppers"));
    const sheet = () => useNavStore.getState().sheet["work:now"];
    await advance(5000);
    expect(sheet()).toEqual({ kind: "backlog", id: "m1" });
    expect(panelText()).toContain("Fade the photo");
    expect(panelText()).not.toContain("Sort the suppers");
    await advance(5000);
    expect(sheet()).toEqual({ kind: "backlog", id: "m1" });
    expect(useNavStore.getState().panel?.trail ?? []).toEqual([]);
    expect(panel()?.textContent ?? "").not.toContain("Dishes");
  });

  it("opens the step itself from a say row", async () => {
    const wait = { kind: "say", title: "The oven step", text: "Say which oven to use", step: "s2" };
    vi.mocked(getProjectMap).mockImplementation(
      () => new Promise((resolve) => setTimeout(() => resolve({ waits: [wait] } as never), 100)),
    );
    serve(feed({ needs_you: [SAY] }));
    useNavStore.setState((s) => ({ hub: "work", view: { ...s.view, work: "now" }, panel: null }));
    const Page = viewDef("work", "now").component;
    function OnlyOnNow() {
      return useNavStore((s) => s.hub === "work" && s.view.work === "now") ? <Page /> : null;
    }
    await mount(<OnlyOnNow />);
    await tap(button(/^1 to say$/));
    await tap(row("Say which oven to use"));
    const nav = useNavStore.getState();
    expect(nav.open["work:projects"]).toEqual({ kind: "project", id: "recipes" });
    expect(nav.panel?.trail).toEqual(["step:s2"]);
  });

  describe("with the browser's history", () => {
    const real = Object.getOwnPropertyDescriptor(window, "history");

    beforeEach(() => {
      const entries: unknown[] = [null];
      let at = 0;
      const go = (by = 0) =>
        void setTimeout(() => {
          if (!by || at + by < 0 || at + by >= entries.length) return;
          at += by;
          const event = new Event("popstate");
          Object.defineProperty(event, "state", { value: structuredClone(entries[at]) });
          window.dispatchEvent(event);
        }, 0);
      const fake = {
        get state() {
          return entries[at];
        },
        get length() {
          return entries.length;
        },
        pushState: (state: unknown) => void entries.splice(++at, entries.length, structuredClone(state)),
        replaceState: (state: unknown) => void (entries[at] = structuredClone(state)),
        go,
        back: () => go(-1),
        forward: () => go(1),
      };
      Object.defineProperty(window, "history", { configurable: true, value: fake });
    });

    afterEach(() => {
      if (real) Object.defineProperty(window, "history", real);
      else delete (window as { history?: History }).history;
    });

    it.each([
      ["Back", () => window.history.back()],
      ["Escape", () => void document.activeElement!.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }))],
    ])("closes a part panel on %s and stays on Now", async (_name, leave) => {
      serve(feed({ needs_you: [SOUPS] }));
      useNavStore.setState((s) => ({ hub: "work", view: { ...s.view, work: "now" }, panel: null }));
      const Page = viewDef("work", "now").component;
      await mount(
        <>
          <Page />
          <HistorySync />
        </>,
      );
      await tap(partBox("Dishes"));
      await act(async () => leave());
      await advance(500);
      expect(panel()).toBeNull();
      const nav = useNavStore.getState();
      expect([nav.hub, nav.view.work]).toEqual(["work", "now"]);
      expect(partBox("Dishes")).toBeTruthy();
    });
  });
});

describe("LivePanel on the stream", () => {
  const ready = () => hear(() => last().handlers.onReady());

  const countOver = async (ms: number) => {
    const before = calls();
    await advance(ms);
    return calls() - before;
  };

  it("asks every 15 seconds while connected, and every 5 again after a drop", async () => {
    serve(payload());
    await mount();
    await ready();
    await advance(20_000);
    let connected = 0;
    for (let i = 0; i < 4; i++) {
      await hear(() => last().handlers.onBytes?.());
      connected += await countOver(15_000);
    }
    expect(connected).toBeGreaterThanOrEqual(3);
    expect(connected).toBeLessThanOrEqual(5);
    await hear(() => last().drop());
    await advance(20_000);
    const alone = await countOver(50_000);
    expect(alone).toBeGreaterThanOrEqual(9);
    expect(alone).toBeLessThanOrEqual(11);
  });

  it("asks at once for a step, a session or an activity notice", async () => {
    serve(payload());
    await mount();
    await ready();
    const notices = [
      () => last().handlers.onStep({ job: "j-1", at: secondsAgo(0), event: {} }),
      () => last().handlers.onSessions?.(["u1"]),
      () => last().handlers.onEvent({ id: 1, at: secondsAgo(0), kind: "job", title: "x", status: "ok", trace: null, refs: {}, duration_ms: null }),
    ];
    for (const notice of notices) {
      await advance(2000);
      const before = calls();
      await hear(notice);
      expect(calls()).toBe(before + 1);
    }
  });

  it("never calls a connected quiet page old", async () => {
    serve(payload());
    await mount();
    await ready();
    for (let s = 1; s <= 90; s++) {
      if (s % 20 === 0) await hear(() => last().handlers.onBytes?.());
      await advance(1000);
      expect([s, pill().textContent?.trim()]).toEqual([s, "live"]);
    }
  });

  it("does not read old the moment the stream drops", async () => {
    vi.mocked(getLive).mockImplementation(() => new Promise(() => undefined));
    await mount();
    vi.mocked(getLive).mockResolvedValueOnce(payload());
    await hear(() => last().handlers.onReady());
    await advance(5000);
    await hear(() => last().handlers.onSessions?.(["u1"]));
    await advance(18_000);
    await hear(() => last().drop());
    await advance(1000);
    expect(pill().textContent?.trim()).toBe("live");
  });

  it("calls a connected page old after three slow intervals with no answer", async () => {
    vi.mocked(getLive).mockImplementation(() => new Promise(() => undefined));
    vi.mocked(getLive).mockResolvedValueOnce(payload());
    await mount();
    await ready();
    await advance(40_000);
    expect(pill().textContent).toContain("live");
    await advance(7000);
    expect(pill().textContent).toContain("old");
  });
});

describe("a run that finishes while you watch", () => {
  const OLD = done({ id: "j1", title: "Backfill the digest" });
  const ALSO = done({ id: "j2", title: "Tidy the seed list" });
  const NEW = done({ id: "j3", title: "Compare note tools" });
  const TITLES = [OLD.title, ALSO.title, NEW.title];

  const chain = (title: string, others: string[]) => {
    const row = others.length ? rowOf(title, [title, ...others]) : one(title);
    const around = [row, ...row.querySelectorAll("*")];
    if (!others.length) for (let up = row.parentElement; up; up = up.parentElement) around.push(up);
    return around.map((el) => el.getAttribute("class") ?? "").join(" ");
  };
  const ENTERS = /starting:/;

  it("grows in, with motion off on request, while the first draw has no such row", async () => {
    serve(payload({ recent: [OLD, ALSO] }), payload({ recent: [NEW, OLD, ALSO] }));
    await mount();
    expect(chain(OLD.title, [ALSO.title])).not.toMatch(ENTERS);
    expect(chain(ALSO.title, [OLD.title])).not.toMatch(ENTERS);
    await advance(5000);
    const rest = (title: string) => TITLES.filter((t) => t !== title);
    expect(chain(NEW.title, rest(NEW.title))).toMatch(ENTERS);
    expect(chain(NEW.title, rest(NEW.title))).toContain("motion-reduce:");
    expect(chain(OLD.title, rest(OLD.title))).not.toMatch(ENTERS);
    expect(chain(ALSO.title, rest(ALSO.title))).not.toMatch(ENTERS);
  });

  it("grows in when it is the first run to finish on a page that showed none", async () => {
    serve(payload(), payload({ recent: [NEW] }));
    await mount();
    await advance(5000);
    expect(chain(NEW.title, [])).toMatch(ENTERS);
  });

  it.each([
    ["done", "Done"],
    ["failed", "Failed"],
  ] as const)("reads a finished card that is %s as a job's outcome, ignoring keys it does not know", async (outcome, word) => {
    const card = { ...done({ id: "c1", title: "Sort the jars", outcome }), kind: "card" as const, card_id: "item:c1", extra: 1 };
    serve(payload({ recent: [card, OLD] }));
    await mount();
    expect(rowOf("Sort the jars", ["Sort the jars", OLD.title]).textContent).toContain(word);
  });
});
