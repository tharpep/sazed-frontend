import { describe, expect, it } from "vitest";

import type { Note, SavedLink } from "@/api/notes";
import { isFillingIn, itemLink, itemName, linkName, linkNotice, linkOf, linksKey, linksLeft, noteTitle, repeatText, shownLink, sidePicture } from "./links";

const URL = "https://www.shop.example/products/28l-blast-travel-backpack";
const PICTURE = "links/0123456789abcdef0123.webp";

function link(over: Partial<SavedLink> = {}): SavedLink {
  return { url: URL, state: "ok", title: "Backpack", line: null, picture: PICTURE, has_words: true, ...over };
}

function note(excerpt: string, links: SavedLink[], over: Partial<Note> = {}): Note {
  return {
    path: "notes/a.md",
    folder: "notes",
    title: excerpt,
    time: "2026-12-28T12:00:00Z",
    source: null,
    excerpt,
    match: null,
    topic: null,
    filed: null,
    pinned: false,
    list: null,
    links,
    ...over,
  };
}

describe("a list item that is only a link", () => {
  it("is called by its page once Sazed has looked at it", () => {
    expect(itemLink(URL, [link()])).toEqual(link());
    expect(itemName(`<${URL}>`, [link()])).toBe("Backpack");
    expect(itemName(URL, [link({ state: "unknown", title: null })])).toBe("28l blast travel backpack");
    expect(itemName(URL, [link({ state: "new", title: null })])).toBe(URL);
    expect(itemName(URL, undefined)).toBe(URL);
  });

  it("keeps the user's own words, and never takes another page's name", () => {
    expect(itemName(`${URL} for mum`, [link()])).toBe(`${URL} for mum`);
    expect(itemName(`${URL}?variant=2`, [link()])).toBe(`${URL}?variant=2`);
  });
});

describe("a note that is only a link", () => {
  it("is shown as its page once Sazed has looked at it", () => {
    expect(linkOf(note(URL, [link()]))).toEqual(link());
    expect(noteTitle(note(URL, [link()]))).toBe("Backpack");
    expect(linkOf(note(URL, [link({ state: "new", title: null })]))).toBeNull();
    expect(noteTitle(note(URL, [link({ state: "new", title: null })]))).toBe(URL);
    expect(linkOf(note(`${URL} for mum`, [link()]))).toBeNull();
    expect(linkOf(note(URL, []))).toBeNull();
    expect(linkOf(note(URL, [link()], { images: ["attachments/x.webp"] }))).toBeNull();
    expect(linkOf(note(`<${URL}>`, [link()]))).toEqual(link());
    expect(linkOf({ ...note(URL, []), links: undefined })).toBeNull();
  });
});

describe("sidePicture", () => {
  it("sits beside words of the user's own, unless the note has a photo or is a list", () => {
    const words = `for mum ${URL}`;
    expect(sidePicture(note(words, [link({ picture: null }), link()]))).toBe(PICTURE);
    expect(sidePicture(note(URL, [link()]))).toBeNull();
    expect(sidePicture(note(words, [link()], { images: ["attachments/x.webp"] }))).toBeNull();
    expect(sidePicture(note(words, [link()], { list: { done: 0, total: 1 } }))).toBeNull();
  });
});

describe("linkName", () => {
  const named = (url: string) => linkName(link({ url, title: null }));
  it("is the title, else the words of the address, else the site", () => {
    expect(linkName(link())).toBe("Backpack");
    expect(named(URL)).toBe("28l blast travel backpack");
    expect(named("https://shop.example/red-hat_large.html?x=1")).toBe("Red hat large");
    expect(named("https://shop.example/story/12345")).toBe("Story");
    expect(named("https://www.shop.example/")).toBe("shop.example");
    expect(named("https://shop.example/%E0%A4%A")).toBe("shop.example");
  });
});

describe("linkNotice", () => {
  it("only promises words that were kept", () => {
    expect(linkNotice(link())).toBeNull();
    expect(linkNotice(link({ state: "gone" }))).toBe("This page is gone. Its words are still here.");
    expect(linkNotice(link({ state: "gone", has_words: false }))).toBe("This page is gone.");
    expect(linkNotice(link({ state: "unknown" }))).toBe("Couldn't open the page. The name is from its address.");
  });
});

describe("shownLink", () => {
  it("is the note's one page, and never a list's", () => {
    expect(shownLink(URL, [link()], false)).toEqual(link());
    expect(shownLink(`for mum ${URL}`, [link()], false)).toEqual(link());
    expect(shownLink(`for mum ${URL}`, [link({ state: "unknown", title: null })], false)).toBeNull();
    expect(shownLink(URL, [link({ state: "unknown", title: null })], false)).not.toBeNull();
    expect(shownLink(URL, [link()], true)).toBeNull();
    expect(shownLink("two", [link(), link()], false)).toBeNull();
    expect(shownLink("none", undefined, false)).toBeNull();
  });
});

describe("linksLeft", () => {
  it("drops a page whose link the text no longer holds", () => {
    const other = link({ url: "https://b.example/" });
    expect(linksLeft(`now ${URL}`, [other, link()])).toEqual([link()]);
    expect(linksKey([link()])).not.toBe(linksKey([link({ state: "new" })]));
  });
});

describe("isFillingIn", () => {
  const saved = Date.parse("2026-12-28T12:00:00Z");
  it("holds for a few minutes after a save, while its link is still new", () => {
    const fresh = link({ state: "new" });
    expect(isFillingIn(note(URL, [fresh]), saved + 60_000)).toBe(true);
    expect(isFillingIn(note(URL, [fresh]), saved + 4 * 60_000)).toBe(false);
    expect(isFillingIn(note(URL, [link()]), saved)).toBe(false);
    expect(isFillingIn(note(URL, [fresh], { folder: "claude" }), saved)).toBe(false);
  });
});

describe("repeatText", () => {
  it("says when and under what the link was first saved", () => {
    const now = new Date(2026, 11, 28);
    const at = (y: number, m: number, d: number) => new Date(y, m, d, 12).toISOString();
    expect(repeatText({ path: "a", captured: at(2026, 11, 2), topic: "Games list" }, now)).toBe(
      "Already saved on Dec 2, under Games list."
    );
    expect(repeatText({ path: "a", captured: at(2025, 5, 9), topic: null }, now)).toBe("Already saved on Jun 9, 2025.");
  });
});
