import { describe, expect, it } from "vitest";

import type { MapCard } from "@/api/plans";
import { serveMap, type DraftStop } from "@/dev/mocks/planMap/model";

import { clampLane, countsLine, progressText, STOPS_PER_LANE, stopsIn, viewMap, type StopStatus, type ViewStop } from "./model";

const lanes = [
  { id: "a", name: "Lane A" },
  { id: "b", name: "Lane B" },
];

const byHand = (id: string, lane: string, status: StopStatus): DraftStop => ({ id, lane, title: id, status });
const card = (n: number, stage: MapCard["stage"]): MapCard => ({ id: `item:${n}`, title: `Card ${n}`, stage });
const linked = (id: string, lane: string, cards: MapCard[], extra: Partial<DraftStop> = {}): DraftStop => ({
  id,
  lane,
  title: id,
  links: [`section:${id}`],
  cards,
  ...extra,
});

const view = (drafts: DraftStop[]) => viewMap(serveMap(lanes, drafts, []));
const currentIn = (drafts: DraftStop[], lane: string) => stopsIn(view(drafts), lane).find((s) => s.view.current)?.id;
const stop = (drafts: DraftStop[], id: string): ViewStop => view(drafts).stops.find((s) => s.id === id)!;

describe("viewMap current stop", () => {
  it("picks the first needs_me or in_flight stop in the lane", () => {
    const drafts = [byHand("s1", "a", "done"), byHand("s2", "a", "in_flight"), byHand("s3", "a", "needs_me"), byHand("s4", "a", "next")];
    expect(currentIn(drafts, "a")).toBe("s2");
  });

  it("prefers a needs_me or in_flight stop over an earlier blocked one", () => {
    const drafts = [byHand("s1", "a", "blocked"), byHand("s2", "a", "next"), byHand("s3", "a", "needs_me")];
    expect(currentIn(drafts, "a")).toBe("s3");
  });

  it("falls back to the first blocked stop when none is active", () => {
    const drafts = [byHand("s1", "a", "next"), byHand("s2", "a", "blocked"), byHand("s3", "a", "blocked")];
    expect(currentIn(drafts, "a")).toBe("s2");
  });

  it("falls back to the first next stop when none is active or blocked", () => {
    const drafts = [byHand("s1", "a", "done"), byHand("s2", "a", "planned"), byHand("s3", "a", "next"), byHand("s4", "a", "next")];
    expect(currentIn(drafts, "a")).toBe("s3");
  });

  it("marks no stop current when the lane has only done, planned or dropped stops", () => {
    const drafts = [byHand("s1", "a", "done"), byHand("s2", "a", "planned"), byHand("s3", "a", "dropped")];
    expect(currentIn(drafts, "a")).toBeUndefined();
  });

  it("marks exactly one stop per lane", () => {
    const drafts = [byHand("s1", "a", "in_flight"), byHand("s2", "a", "in_flight"), byHand("s3", "b", "next"), byHand("s4", "b", "next")];
    const current = view(drafts).stops.filter((s) => s.view.current);
    expect(current.map((s) => s.id)).toEqual(["s1", "s3"]);
  });
});

describe("viewMap going and broken links", () => {
  it("counts cards in the doing stage as going", () => {
    const s = stop([linked("s1", "a", [card(1, "doing"), card(2, "doing"), card(3, "next"), card(4, "done")])], "s1");
    expect(s.view.going).toBe(2);
  });

  it("counts none going when no card is doing", () => {
    expect(stop([linked("s1", "a", [card(1, "next"), card(2, "needs_me")])], "s1").view.going).toBe(0);
  });

  it("collects the broken links the server reports for that stop only", () => {
    const drafts = [
      linked("s1", "a", [], { links: ["section:gone", "item:dead"], broken: ["section:gone", "item:dead"] }),
      linked("s2", "a", [card(1, "next")]),
    ];
    expect(stop(drafts, "s1").view.broken).toEqual(["section:gone", "item:dead"]);
    expect(stop(drafts, "s2").view.broken).toEqual([]);
  });

  it("keeps the served stops, lanes and edges as they came", () => {
    const api = serveMap(lanes, [byHand("s1", "a", "next")], [{ from: "s1", to: "s1" }]);
    const out = viewMap(api);
    expect(out.lanes).toEqual(api.lanes);
    expect(out.edges).toEqual(api.edges);
    expect(out.problems).toEqual(api.problems);
    expect(out.stops[0].resolved).toEqual(api.stops[0].resolved);
  });
});

describe("countsLine", () => {
  const stops = (...statuses: StopStatus[]) => view(statuses.map((s, i) => byHand(`s${i}`, "a", s))).stops;
  const parts = (line: string) => line.split(" · ");

  it("counts the stops and each status present", () => {
    const line = parts(countsLine(stops("done", "done", "next")));
    expect(line[0]).toBe("3 stops");
    expect(line.slice(1).sort()).toEqual(["1 next", "2 done"]);
  });

  it("uses the singular for one stop", () => {
    expect(parts(countsLine(stops("planned")))).toEqual(["1 stop", "1 planned"]);
  });

  it("words needs_me as people needing the user", () => {
    expect(parts(countsLine(stops("needs_me")))).toEqual(["1 stop", "1 needs you"]);
    expect(parts(countsLine(stops("needs_me", "needs_me")))).toEqual(["2 stops", "2 need you"]);
  });

  it("omits statuses with no stops", () => {
    const line = countsLine(stops("dropped", "done", "blocked", "needs_me"));
    expect(parts(line)).toHaveLength(5);
    expect(line).not.toContain("planned");
    expect(line).not.toContain("next");
  });

  it("gives just the stop count for no stops", () => {
    expect(countsLine([])).toBe("0 stops");
  });
});

describe("progressText", () => {
  it("shows the stop's note over any card progress", () => {
    const s = stop([linked("s1", "a", [card(1, "done")])], "s1");
    const noted = { ...s, resolved: { ...s.resolved, note: "waiting on the vendor" } };
    expect(progressText(noted)).toBe("waiting on the vendor");
  });

  it("is null when the stop has no cards", () => {
    expect(progressText(stop([byHand("s1", "a", "next")], "s1"))).toBeNull();
  });

  it("says every card dropped when all its cards are dismissed or stale", () => {
    expect(progressText(stop([linked("s1", "a", [card(1, "dismissed"), card(2, "stale")])], "s1"))).toBe("every card dropped");
  });

  it("gives done of total with the going count", () => {
    const s = stop([linked("s1", "a", [card(1, "done"), card(2, "doing"), card(3, "next")])], "s1");
    expect(progressText(s)).toBe("1 of 3 done · 1 going");
  });

  it("leaves out going when nothing is doing", () => {
    const s = stop([linked("s1", "a", [card(1, "done"), card(2, "next")])], "s1");
    expect(progressText(s)).toBe("1 of 2 done");
  });

  it("does not count dropped cards in the total", () => {
    const s = stop([linked("s1", "a", [card(1, "done"), card(2, "dismissed"), card(3, "next")])], "s1");
    expect(progressText(s)).toBe("1 of 2 done");
  });
});

describe("clampLane", () => {
  const items = (n: number) => Array.from({ length: n }, (_, i) => i);

  it("shows the limit and hides the rest over it", () => {
    const { shown, hidden } = clampLane(items(STOPS_PER_LANE + 3));
    expect(shown).toEqual(items(STOPS_PER_LANE));
    expect(hidden).toBe(3);
  });

  it("hides nothing at the limit", () => {
    const { shown, hidden } = clampLane(items(STOPS_PER_LANE));
    expect(shown).toHaveLength(STOPS_PER_LANE);
    expect(hidden).toBe(0);
  });

  it("hides nothing under the limit and keeps every item", () => {
    expect(clampLane(items(2))).toEqual({ shown: [0, 1], hidden: 0 });
    expect(clampLane([])).toEqual({ shown: [], hidden: 0 });
  });

  it("takes the limit as a second argument", () => {
    expect(clampLane(items(5), 2)).toEqual({ shown: [0, 1], hidden: 3 });
  });
});
