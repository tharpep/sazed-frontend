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
vi.mock("@ricky0123/vad-web", () => ({ MicVAD: { new: vi.fn() } }));

import { getLive } from "@/api/live";

import { RECIPES, TIDE, computer, done, on, openUnit, payload, secondsAgo, toMerge, toRead } from "./liveFixtures";
import { advance, installHarness, mount, one, pill, press, serve, tappable, text } from "./liveHarness";
import { button, mountNow, numbersIn, panel, panelText, panelTitle, partBox, row, tap } from "./nowHarness";

installHarness("phone");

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
