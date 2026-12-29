import { describe, expect, it } from "vitest";

import {
  domainOf,
  flatten,
  forReading,
  isAttachment,
  isLinkOnly,
  linkCitations,
  onlyLink,
  sourcesOf,
  stripCitations,
  titleAndRest,
  withoutImages,
} from "./preview";

const ANSWER =
  "Go with Armbian for speed. [1] (https://www.armbian.example.com/x), [2] (https://wiki.example.org/arm)\n\nIt boots fast. [2] (https://wiki.example.org/arm)";

describe("sourcesOf", () => {
  it("lists each cited link once, in order, with its site name", () => {
    expect(sourcesOf(ANSWER)).toEqual([
      { n: "1", url: "https://www.armbian.example.com/x", domain: "armbian.example.com" },
      { n: "2", url: "https://wiki.example.org/arm", domain: "wiki.example.org" },
    ]);
  });

  it("finds nothing in a note without citations", () => {
    expect(sourcesOf("Ask Dana about the 401k match")).toEqual([]);
  });
});

describe("stripCitations", () => {
  it("drops the citations and keeps the sentences tidy", () => {
    expect(stripCitations(ANSWER)).toBe("Go with Armbian for speed.\n\nIt boots fast.");
  });
});

describe("linkCitations", () => {
  it("turns each citation into a markdown link named by its number", () => {
    expect(linkCitations("Fast. [1] (https://a.example.com/x)")).toBe("Fast. [1](https://a.example.com/x)");
  });
});

describe("links in brackets after a word", () => {
  const WORDS =
    "Run Outlast 1 (https://www.google.com/search?q=outlast) and read the guide (https://junubgames.example.com/g).";

  it("are hidden on the card", () => {
    expect(stripCitations(WORDS)).toBe("Run Outlast 1 and read the guide.");
  });

  it("are hidden on the card even when the excerpt cuts one off", () => {
    expect(stripCitations("Run Outlast 1 (https://www.google.com/search?q=out")).toBe("Run Outlast 1");
  });

  it("count as sources unless they are a search", () => {
    expect(sourcesOf(WORDS)).toEqual([{ n: "1", url: "https://junubgames.example.com/g", domain: "junubgames.example.com" }]);
  });

  it("become a small link in the opened note", () => {
    expect(linkCitations("Outlast 1 (https://www.google.com/search?q=o)")).toBe(
      "Outlast 1 [↗](https://www.google.com/search?q=o)"
    );
  });
});

describe("titleAndRest", () => {
  it("takes a leading heading as the title", () => {
    expect(titleAndRest("# Garage shelf\nFour brackets.")).toEqual({ title: "Garage shelf", rest: "Four brackets." });
  });

  it("takes the first sentence when it is short enough", () => {
    expect(titleAndRest(ANSWER).title).toBe("Go with Armbian for speed.");
    expect(titleAndRest(ANSWER).rest).toBe("It boots fast.");
  });

  it("takes a short first line whole", () => {
    expect(titleAndRest("Groceries\neggs")).toEqual({ title: "Groceries", rest: "eggs" });
  });

  it("keeps a long first sentence whole and leaves the cut to the card", () => {
    const long = `${"word ".repeat(30)}end. Next one.`;
    expect(titleAndRest(long)).toEqual({ title: `${"word ".repeat(30)}end.`, rest: "Next one." });
  });
});

describe("forReading", () => {
  it("reads a single line break as a new paragraph but leaves lists alone", () => {
    expect(forReading("One.\nTwo.\n- a\n- b")).toBe("One.\n\nTwo.\n- a\n- b");
  });
});

describe("flatten", () => {
  it("reads markdown as plain lines", () => {
    expect(flatten("## Tweaks\n\n- **Audio.** Install an EQ.\n- [ ] eggs\n\n\nDone `now`")).toBe(
      "Tweaks\n• Audio. Install an EQ.\n☐ eggs\nDone now"
    );
  });

  it("drops a merged note's date emphasis and rules", () => {
    expect(flatten("## Dock\n_2026-11-30_\n\nOrdered.\n\n---\n\n## Launcher\n*soon*, try_this")).toBe(
      "Dock\n2026-11-30\nOrdered.\nLauncher\nsoon, try_this"
    );
  });
});

describe("links", () => {
  it("knows a note that is only a link", () => {
    expect(isLinkOnly("  https://www.theverge.com/a/b  ")).toBe(true);
    expect(isLinkOnly("<Https://www.theverge.com/a/b>")).toBe(true);
    expect(onlyLink(" <https://www.theverge.com/a/b> ")).toBe("https://www.theverge.com/a/b");
    expect(isLinkOnly("read https://www.theverge.com/a/b")).toBe(false);
  });

  it("names a site without its www", () => {
    expect(domainOf("https://www.theverge.com/a")).toBe("theverge.com");
    expect(domainOf("not a url")).toBe("not a url");
  });
});

describe("image lines", () => {
  const WITH_IMAGES = "Thor Pro dock order.\n\n![](/attachments/2026-12/abc12345-1.webp)\n![](/attachments/2026-12/abc12345-2.jpg)";

  it("are left out when the note is read as words", () => {
    expect(withoutImages(WITH_IMAGES)).toBe("Thor Pro dock order.");
    expect(withoutImages("![](/attachments/2026-12/abc12345-1.webp)")).toBe("");
  });

  it("never become a card's title or rest", () => {
    expect(titleAndRest(WITH_IMAGES)).toEqual({ title: "Thor Pro dock order.", rest: "" });
    expect(titleAndRest("![](attachments/2026-12/abc12345-1.webp)\nReceipt")).toEqual({ title: "Receipt", rest: "" });
  });

  it("are dropped with the citations", () => {
    expect(stripCitations(`${ANSWER}\n![](/attachments/2026-12/abc12345-1.webp)`)).toBe(
      "Go with Armbian for speed.\n\nIt boots fast."
    );
  });

  it("are kept for the opened note", () => {
    expect(forReading(WITH_IMAGES)).toContain("![](/attachments/2026-12/abc12345-2.jpg)");
  });

  it("leave an image inside a sentence alone", () => {
    expect(withoutImages("see ![](/attachments/2026-12/abc12345-1.webp) here")).toBe(
      "see ![](/attachments/2026-12/abc12345-1.webp) here"
    );
  });

  it("know which image sources are the vault's", () => {
    expect(isAttachment("/attachments/2026-12/abc12345-1.webp")).toBe(true);
    expect(isAttachment("https://example.com/a.png")).toBe(false);
  });
});
