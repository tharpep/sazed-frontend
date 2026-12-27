// @vitest-environment happy-dom
import { act } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/api/live", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/api/live")>()),
  getLive: vi.fn(),
}));

import { getLive } from "@/api/live";

import { done, payload, secondsAgo, unit } from "./liveFixtures";
import { advance, installHarness, mount, one, pill, serve, text } from "./liveHarness";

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

  it("does not read stale on waking, before the new answer has had its time", async () => {
    await mount();
    await answer(0, "First answer");
    hide(true);
    await advance(60_000);
    hide(false);
    await advance(1000);
    expect(pill().textContent).toContain("live");
    await advance(16_000);
    expect(pill().textContent).toContain("stale");
  });

  it("does not read stale after a freeze that sent no visibility event", async () => {
    await mount();
    await answer(0, "First answer");
    vi.setSystemTime(Date.now() + 60_000);
    await advance(1000);
    expect(pill().textContent).toContain("live");
  });

  it("reads stale once answers stop coming, and live when they resume", async () => {
    await mount();
    await answer(0, "First answer");
    await advance(15_000);
    expect(pill().textContent).toContain("live");
    await advance(1000);
    expect(pill().textContent).toContain("stale");
    await answer(answers.length - 1, "Later answer");
    expect(pill().textContent).toContain("live");
  });
});

describe("LivePanel pill", () => {
  it("reads live with the age of the last event, measured from the payload's now", async () => {
    serve(payload({ last_event_at: secondsAgo(4) }));
    await mount();
    expect(pill().textContent).toContain("live");
    expect(pill().textContent).toContain("last event 4s ago");
  });

  it("ticks the age and the elapsed times between polls", async () => {
    serve(payload({ last_event_at: secondsAgo(4), running: [unit({ title: "Wire the feed", elapsed_s: 118 })] }));
    await mount();
    expect(pill().textContent).toContain("last event 4s ago");
    expect(text()).toContain("1m");
    await advance(3000);
    expect(calls()).toBe(1);
    expect(pill().textContent).toContain("last event 7s ago");
    expect(text()).toContain("2m");
  });

  it("keeps the last payload on screen and reads stale when a poll fails", async () => {
    serve(payload({ recent: [done({ title: "Backfill the digest" })] }), new Error("down"));
    await mount();
    expect(text()).toContain("Backfill the digest");
    expect(pill().textContent).not.toContain("stale");
    await advance(5000);
    expect(calls()).toBe(2);
    expect(text()).toContain("Backfill the digest");
    expect(pill().textContent).toContain("stale");
  });

  it("reads live again once a later poll succeeds", async () => {
    serve(payload(), new Error("down"), payload());
    await mount();
    await advance(5000);
    expect(pill().textContent).toContain("stale");
    await advance(5000);
    expect(pill().textContent).not.toContain("stale");
    expect(pill().textContent).toContain("live");
  });

  it("reads stale while degraded is not empty, and the panel names the failed sources in words", async () => {
    serve(payload({ degraded: ["session_events", "held"] }));
    await mount();
    expect(pill().textContent).toContain("stale");
    expect(text()).toContain("Couldn't load session activity, held actions.");
  });

  it("reads live when degraded is empty", async () => {
    serve(payload({ degraded: [] }));
    await mount();
    expect(pill().textContent).not.toContain("stale");
    expect(text()).not.toContain("Couldn't load");
  });

  it("does not call the board quiet when running work failed to load", async () => {
    serve(payload({ degraded: ["command"] }));
    await mount();
    expect(text()).toContain("Couldn't load running work and what needs you.");
    expect(text()).not.toMatch(/Nothing is running|Running now0/);
  });

  it("keeps the ticking age out of what a screen reader announces", async () => {
    serve(payload());
    await mount();
    expect(one(/last event/).closest('[aria-live="off"]')).not.toBeNull();
    expect(pill().contains(one(/last event/))).toBe(true);
  });
});
