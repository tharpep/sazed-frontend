import { describe, expect, it } from "vitest";

import {
  asList,
  cardItems,
  leftLabel,
  listItems,
  listTitle,
  openPreview,
  shownItems,
} from "./lists";

const TEXT = "Groceries\n- [ ] milk\nnotes here\n- [x] eggs\n- [X]  bread  \n- [ ] tea";

describe("listItems", () => {
  it("returns items in file order with line, trimmed label and done", () => {
    expect(listItems(TEXT)).toEqual([
      { line: 1, text: "milk", done: false },
      { line: 3, text: "eggs", done: true },
      { line: 4, text: "bread", done: true },
      { line: 5, text: "tea", done: false },
    ]);
  });

  it("ignores indented lines, blank labels and other markers", () => {
    expect(listItems("  - [ ] a\n- [ ] \n- [ ]  \n- [y] b\n* [ ] c\n-[ ] d\n- [ ]e")).toEqual([]);
  });

  it("returns nothing for empty text", () => {
    expect(listItems("")).toEqual([]);
  });
});

describe("shownItems", () => {
  it("puts open items first, each group in file order", () => {
    expect(shownItems(listItems(TEXT)).map((item) => item.text)).toEqual([
      "milk",
      "tea",
      "eggs",
      "bread",
    ]);
  });

  it("returns an empty list for no items", () => {
    expect(shownItems([])).toEqual([]);
  });
});

describe("asList", () => {
  it("keeps the first line and turns the rest into items", () => {
    expect(asList("Plan\nbuy milk\n- call mum\n* tea\n• eggs")).toBe(
      "Plan\n- [ ] buy milk\n- [ ] call mum\n- [ ] tea\n- [ ] eggs",
    );
  });

  it("keeps lines that are already items and drops blank lines", () => {
    expect(asList("Plan\n\n- [x] done\n\n  spaced  \n- [ ] open")).toBe(
      "Plan\n- [x] done\n- [ ] spaced\n- [ ] open",
    );
  });

  it("strips only one leading marker", () => {
    expect(asList("T\n- - x")).toBe("T\n- [ ] - x");
  });

  it("returns a single line as it is", () => {
    expect(asList("Just one")).toBe("Just one");
    expect(asList("\n\nJust one\n\n")).toBe("Just one");
  });
});

describe("listTitle", () => {
  it("returns the first non-empty non-item line without # marks", () => {
    expect(listTitle("\n## Shopping \n- [ ] a")).toBe("Shopping");
    expect(listTitle("- [ ] a\nLater title")).toBe("Later title");
  });

  it("returns List when there is no such line", () => {
    expect(listTitle("- [ ] a\n\n")).toBe("List");
    expect(listTitle("")).toBe("List");
    expect(listTitle("###")).toBe("List");
  });
});

describe("openPreview", () => {
  it("joins the open labels", () => {
    expect(openPreview(TEXT, undefined)).toBe("milk, tea");
    const page = { url: "https://shop.example/bag", state: "ok" as const, title: "Backpack", line: null, picture: null, has_words: false };
    expect(openPreview(`T\n- [ ] ${page.url}\n- [ ] tea`, [page])).toBe("Backpack, tea");
  });

  it("says All done when every item is checked", () => {
    expect(openPreview("T\n- [x] a", undefined)).toBe("All done");
  });

  it("says No items yet when there are none", () => {
    expect(openPreview("T", undefined)).toBe("No items yet");
  });
});

describe("leftLabel", () => {
  it("says how many are left", () => {
    expect(leftLabel({ done: 1, total: 4 })).toBe("3 left");
    expect(leftLabel({ done: 0, total: 1 })).toBe("1 left");
  });

  it("says Done when all are checked", () => {
    expect(leftLabel({ done: 2, total: 2 })).toBe("Done");
  });

  it("says Empty when there are no items", () => {
    expect(leftLabel({ done: 0, total: 0 })).toBe("Empty");
  });
});

describe("cardItems", () => {
  const six = "T\n- [x] a\n- [ ] b\n- [ ] c\n- [x] d\n- [ ] e\n- [ ] f";

  it("returns the first four shown items and how many were left out", () => {
    const { items, more } = cardItems(six);
    expect(items.map((item) => item.text)).toEqual(["b", "c", "e", "f"]);
    expect(more).toBe(2);
  });

  it("honours max", () => {
    expect(cardItems(six, 1)).toEqual({ items: [{ line: 2, text: "b", done: false }], more: 5 });
  });

  it("leaves nothing out when the list is short", () => {
    expect(cardItems("T\n- [ ] a")).toEqual({ items: [{ line: 1, text: "a", done: false }], more: 0 });
    expect(cardItems("T")).toEqual({ items: [], more: 0 });
  });
});
