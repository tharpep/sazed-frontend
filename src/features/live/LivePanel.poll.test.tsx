// @vitest-environment happy-dom
import { act } from "react";
import { describe, expect, it, vi } from "vitest";

vi.mock("@/api/live", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/api/live")>()),
  getLive: vi.fn(),
}));

import { getLive } from "@/api/live";

import { done, payload, secondsAgo, unit } from "./liveFixtures";
import { advance, host, installHarness, mount, pill, serve, text } from "./liveHarness";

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

  it("reads stale while degraded is not empty, and its title names the failed sources", async () => {
    serve(payload({ degraded: ["session_events", "held"] }));
    await mount();
    expect(pill().textContent).toContain("stale");
    const title = pill().closest("[title]")?.getAttribute("title") ?? "";
    expect(title).toContain("session_events");
    expect(title).toContain("held");
  });

  it("reads live when degraded is empty", async () => {
    serve(payload({ degraded: [] }));
    await mount();
    expect(pill().textContent).not.toContain("stale");
    expect(host.querySelector("[title*='session_events']")).toBeNull();
  });
});
