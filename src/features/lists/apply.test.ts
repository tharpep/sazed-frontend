import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { Change, Fact, List } from "@/api/lists";

import { applyChange, applyTo, typedValue } from "./apply";
import { NOW, ago, all, ask, errands, item, linked, onPage, places, typed } from "./listFixtures";

beforeEach(() => vi.useFakeTimers({ now: NOW }));
afterEach(() => vi.useRealTimers());

const ids = (list: List) => list.items.map((i) => i.id);
const landedOn = (id: string) => ({ item: id, at: ago(0), reason: "Because it is a place" });

describe("a list that has the link already", () => {
  it("does not show it twice", () => {
    const link = { do: "add" as const, text: "https://homes.example/maple" };
    const once = applyChange(errands({ items: [] }), link, "new-1");
    expect(applyChange(once, link, "new-2").items).toHaveLength(1);
  });
});

describe("add", () => {
  it("puts words at the end, saved today, without touching the list given", () => {
    const before = errands();
    const after = applyChange(before, { do: "add", text: "  Oat \n  milk " });
    expect(after.items).toHaveLength(3);
    expect(after.items[2]).toMatchObject({ text: "Oat milk", name: "Oat milk", url: null, step: 0, on: null, saved: "2027-01-10", facts: {} });
    expect(before.items).toHaveLength(2);
  });

  it("takes a lone address as a link not yet looked at", () => {
    const added = applyChange(errands(), { do: "add", text: "https://shop.example/lamp" }).items[2];
    expect(added).toMatchObject({ url: "https://shop.example/lamp", name: null, state: "new" });
  });

  it("adds nothing for blank text", () => {
    expect(ids(applyChange(errands(), { do: "add", text: "  \n " }))).toEqual(["stamps", "bike"]);
  });
});

describe("set", () => {
  const list = () => places({ items: [linked("maple", "Maple Court", { step: 1, on: "2027-01-20", note: "Ask about noise", facts: { rent: onPage(1450), area: typed("Northside") } }), linked("willow", "Willow Duplex")] });
  const set = (change: Omit<Extract<Change, { do: "set" }>, "do" | "item">) => applyChange(list(), { do: "set", item: "maple", ...change }).items[0];

  it("clears the day when the step changes without one", () => {
    expect(set({ step: 2 })).toMatchObject({ step: 2, on: null });
  });

  it("keeps the day when the step does not change, and takes a day sent with the step", () => {
    expect(set({ step: 1 })).toMatchObject({ step: 1, on: "2027-01-20" });
    expect(set({ step: 2, on: "2027-02-01" })).toMatchObject({ step: 2, on: "2027-02-01" });
    expect(set({ note: "Call first" })).toMatchObject({ step: 1, on: "2027-01-20", note: "Call first" });
  });

  it("takes the day or the note away on null", () => {
    expect(set({ on: null })).toMatchObject({ on: null, note: "Ask about noise" });
    expect(set({ note: null })).toMatchObject({ note: null, on: "2027-01-20" });
  });

  it("marks a typed fact as yours and takes one away on null, leaving the others", () => {
    expect(set({ facts: { rent: 1500 } }).facts).toEqual({ rent: typed(1500), area: typed("Northside") });
    expect(set({ facts: { area: null } }).facts).toEqual({ rent: onPage(1450) });
  });

  it("changes no other item", () => {
    const before = list();
    expect(applyChange(before, { do: "set", item: "maple", step: 2 }).items[1]).toEqual(before.items[1]);
  });
});

describe("taking items off", () => {
  it("remove drops the item, and takes the landing away only when it was the landed one", () => {
    const list = errands({ landed: landedOn("stamps") });
    expect(applyChange(list, { do: "remove", item: "stamps" })).toMatchObject({ landed: null, items: [{ id: "bike" }] });
    expect(applyChange(list, { do: "remove", item: "bike" }).landed).toEqual(landedOn("stamps"));
  });

  it("clear removes every item on a step that is out, and no other", () => {
    const list = places({ items: [item("a", { step: 3 }), item("b", { step: 2 }), item("c"), item("d", { step: 3 })] });
    expect(ids(applyChange(list, { do: "clear" }))).toEqual(["b", "c"]);
  });

  it("back removes the landed item, and does nothing with no landing", () => {
    expect(applyChange(errands({ landed: landedOn("bike") }), { do: "back" })).toMatchObject({ landed: null, items: [{ id: "stamps" }] });
    expect(ids(applyChange(errands(), { do: "back" }))).toEqual(["stamps", "bike"]);
  });

  it("seen takes the landing away and keeps the item", () => {
    const after = applyChange(errands({ landed: landedOn("bike") }), { do: "seen" });
    expect(after.landed).toBeNull();
    expect(ids(after)).toEqual(["stamps", "bike"]);
  });
});

describe("the list itself", () => {
  it("rename changes the name", () => {
    expect(applyChange(errands(), { do: "rename", name: "Saturday" }).name).toBe("Saturday");
  });

  it("setup replaces only what is given", () => {
    const after = applyChange(places(), { do: "setup", away: true, view: null });
    expect(after).toMatchObject({ away: true, view: null, facts: places().facts, steps: places().steps });
    expect(after).not.toHaveProperty("do");
  });
});

describe("applyTo", () => {
  const data = () =>
    all(
      [
        places({
          landed: landedOn("maple"),
          items: [linked("maple", "Maple Court", { step: 2, on: "2027-01-20", saved: "2027-01-03", note: "Quiet", facts: { rent: typed(1500) } }), linked("willow", "Willow Duplex")],
        }),
        errands(),
      ],
      { asks: [ask()], reading: [{ note: "inbox/r.md", url: "https://homes.example/r", at: ago(0) }] },
    );

  it("moves an item to the end of the other list, keeping its day saved, note and typed facts, and starting over", () => {
    const [from, to] = applyTo(data(), "bbbbbbbbbbbb", [{ do: "move", item: "maple", to: "aaaaaaaaaaaa" }]).lists;
    expect(ids(from)).toEqual(["willow"]);
    expect(from.landed).toBeNull();
    expect(ids(to)).toEqual(["stamps", "bike", "maple"]);
    expect(to.items[2]).toMatchObject({ step: 0, on: null, saved: "2027-01-03", note: "Quiet", facts: { rent: typed(1500) } });
  });

  it("applies several changes in order to the one list", () => {
    const after = applyTo(data(), "aaaaaaaaaaaa", [
      { do: "set", item: "stamps", step: 1 },
      { do: "clear" },
      { do: "add", text: "Envelopes" },
    ]);
    expect(after.lists[1].items.map((i) => i.text)).toEqual(["Fix the bike", "Envelopes"]);
    expect(after.lists[0]).toEqual(data().lists[0]);
    expect(after.asks).toEqual(data().asks);
    expect(after.reading).toEqual(data().reading);
  });

  it("changes nothing for a list that is not there", () => {
    expect(applyTo(data(), "ffffffffffff", [{ do: "add", text: "x" }])).toEqual(data());
  });
});

describe("typedValue", () => {
  const fact = (kind: Fact["kind"]): Fact => ({ key: "f", label: "F", kind });

  it.each([
    ["money", "1450", 1450],
    ["money", "$1,450", 1450],
    ["money", "12.50", 12.5],
    ["number", "14 min", 14],
    ["number", "-3", -3],
    ["yes", "Yes", true],
    ["yes", "y", true],
    ["yes", "no", false],
    ["yes", "N", false],
    ["date", " 2027-02-01 ", "2027-02-01"],
    ["words", "  Cats \n only ", "Cats only"],
  ] as const)("reads %s from %j", (kind, text, value) => {
    expect(typedValue(fact(kind), text)).toBe(value);
  });

  it.each([
    ["money", "ask the agent"],
    ["number", "a few"],
    ["yes", "maybe"],
    ["date", "next Friday"],
    ["date", "2027-2-1"],
  ] as const)("says %s does not fit %j", (kind, text) => {
    expect(typedValue(fact(kind), text)).toBeUndefined();
  });

  it.each(["money", "number", "yes", "date", "words"] as const)("takes a blank %s as taking the value away", (kind) => {
    expect(typedValue(fact(kind), "   ")).toBeNull();
  });

  it("cuts words at 80 characters", () => {
    expect(typedValue(fact("words"), "a".repeat(100))).toBe("a".repeat(80));
    expect(typedValue(fact("words"), `${"a".repeat(79)}🏠🏠`)).toBe(`${"a".repeat(79)}🏠`);
  });

  it("reads a figure that starts at its point, and is not fooled by words", () => {
    expect(typedValue(fact("number"), ".99")).toBe(0.99);
    expect(typedValue(fact("yes"), "not sure")).toBeUndefined();
  });
});
