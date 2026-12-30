import { describe, expect, it } from "vitest";

import { body, card, listOf, part, step, trail, type Part, type Step } from "./mapFixtures";
import { childrenOf, neighbours, partState, stepsOn, topLevel, under, zoneFlow } from "./model";

const ids = (rows: readonly { id: string }[]) => rows.map((r) => r.id);
const map = () => trail().map!;

const nested = () =>
  listOf([part("a", "A", "outer"), part("b", "B", "middle", { in: "a" }), part("c", "C", "inner", { in: "b" }), part("d", "D", "beside")]);

describe("childrenOf", () => {
  it("lists the parts directly inside a part, in the list's order", () => {
    expect(ids(childrenOf(map(), "trail"))).toEqual(["place", "signs", "weather"]);
  });

  it("stops at one level", () => {
    expect(ids(childrenOf(nested(), "a"))).toEqual(["b"]);
  });

  it("is empty for a part with nothing inside", () => {
    expect(childrenOf(map(), "place")).toEqual([]);
  });
});

describe("under", () => {
  it("holds the part and everything inside it, at every level", () => {
    expect(under(nested(), "a")).toEqual(["a", "b", "c"]);
    expect(under(map(), "trail")).toEqual(["trail", "place", "signs", "weather"]);
  });

  it("is the part alone when nothing is inside", () => {
    expect(under(map(), "atlas")).toEqual(["atlas"]);
  });
});

describe("topLevel", () => {
  it.each([
    ["left", ["walker"]],
    ["middle", ["trail"]],
    ["right", ["atlas"]],
    ["below", ["base"]],
  ] as const)("puts the outer parts in the %s zone", (zone, expected) => {
    expect(ids(topLevel(map(), zone))).toEqual(expected);
  });

  it("keeps the list's order within a zone", () => {
    const parts: Part[] = [part("z", "Z", "z", { at: "left" }), part("m", "M", "m"), part("a", "A", "a", { at: "left" })];
    expect(ids(topLevel(listOf(parts), "left"))).toEqual(["z", "a"]);
  });
});

describe("stepsOn", () => {
  it("lists the steps that land on a part, in road order", () => {
    expect(ids(stepsOn(trail(), "place"))).toEqual(["gate", "night", "bridges", "wells", "stairs", "shade"]);
  });

  it("counts a step on each of its parts", () => {
    expect(ids(stepsOn(trail(), "weather"))).toEqual(["rain", "share"]);
    expect(ids(stepsOn(trail(), "atlas"))).toEqual(["share"]);
  });

  it("does not take the steps of the parts inside", () => {
    expect(stepsOn(trail(), "trail")).toEqual([]);
  });
});

function on(steps: Partial<Step>[], done = false) {
  return body({
    map: listOf([part("p", "P", "a part")]),
    road: { plan: null, steps: steps.map((over, i) => step(i + 1, `s${i}`, `Step ${i}`, { parts: ["p"], ...over })) },
    cards: done ? [card("aaaa0001", "Shipped", { stage: "done", status: "done", part: "p" })] : [],
  });
}

describe("partState", () => {
  it("is needs_me when a step on the part needs you now, over one in flight", () => {
    expect(partState(on([{ status: "in_flight" }, { status: "needs_me", needs: "a key" }], true), "p")).toBe("needs_me");
  });

  it("is in_flight when a step on the part is being built, even with nothing finished", () => {
    expect(partState(on([{ status: "next" }, { status: "in_flight" }]), "p")).toBe("in_flight");
  });

  it("does not call for you when the step needs you only later", () => {
    const later: Partial<Step> = { status: "needs_me", needs: "a pick", later: true, waits_for: ["s9"] };
    expect(partState(on([later], true), "p")).toBe("");
    expect(partState(on([later, { status: "in_flight" }], true), "p")).toBe("in_flight");
  });

  const quiet = (now: string[] | undefined, ...statuses: ("next" | "done")[]) =>
    body({
      map: listOf([part("p", "P", "a part", { now })]),
      cards: statuses.map((status, i) => card(`aaaa000${i}`, `Card ${i}`, { status, stage: status, part: "p" })),
    });

  it("is none for a part with open cards, nothing finished and no lines on today", () => {
    expect(partState(quiet(undefined, "next"), "p")).toBe("none");
    expect(partState(quiet([], "next"), "p")).toBe("none");
  });

  it("is empty for a part with no cards", () => {
    expect(partState(quiet(undefined), "p")).toBe("");
    expect(partState(trail(), "walker")).toBe("");
  });

  it("is empty for a part whose lines say what works today", () => {
    expect(partState(quiet(["It saves a walk"], "next"), "p")).toBe("");
  });

  it("is empty for a quiet part that has a finished card", () => {
    expect(partState(quiet(undefined, "next", "done"), "p")).toBe("");
  });

  it("reads each part of the trail", () => {
    const data = trail();
    expect(partState(data, "place")).toBe("in_flight");
    expect(partState(data, "signs")).toBe("needs_me");
    expect(partState(data, "weather")).toBe("");
  });
});

describe("neighbours", () => {
  it("names the parts linked with a part, whichever way the link points", () => {
    expect(neighbours(map(), "trail")).toEqual(["walker", "atlas"]);
    expect(neighbours(map(), "atlas")).toEqual(["trail", "signs"]);
  });

  it("is empty for a part with no link", () => {
    expect(neighbours(map(), "base")).toEqual([]);
  });
});

describe("zoneFlow", () => {
  it("is down when links run from the first zone to the second, counting parts inside a group", () => {
    expect(zoneFlow(map(), "left", "middle")).toBe("down");
  });

  it("is up when they run only the other way", () => {
    expect(zoneFlow(map(), "middle", "left")).toBe("up");
  });

  it("is both when they run each way", () => {
    expect(zoneFlow(map(), "middle", "right")).toBe("both");
  });

  it("is null when no link joins the two zones", () => {
    expect(zoneFlow(map(), "left", "right")).toBeNull();
  });
});
