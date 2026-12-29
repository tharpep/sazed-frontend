import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import type { Note, SavedLink } from "@/api/notes";
import { LinkPage } from "./LinkPage";
import { NoteCard } from "./NoteCard";

const URL = "https://www.shop.example/28l-travel-backpack";
const link: SavedLink = { url: URL, state: "ok", title: "Backpack", line: "Fits a cabin.", picture: "links/a.webp", has_words: true };

function card(over: Partial<Note>): string {
  const note: Note = {
    path: "notes/Shopping/a.md",
    folder: "notes",
    title: URL,
    time: "2026-12-02T12:00:00Z",
    source: null,
    excerpt: URL,
    match: null,
    topic: "Shopping",
    filed: null,
    pinned: false,
    list: null,
    links: [link],
    ...over,
  };
  return renderToStaticMarkup(<NoteCard note={note} now={new Date("2026-12-28T12:00:00Z")} onOpen={vi.fn()} onMove={vi.fn()} />);
}

describe("NoteCard", () => {
  it("shows a saved link as its page", () => {
    const html = card({});
    expect(html).toContain("aspect-video");
    expect(html).toContain("Backpack");
    expect(html).toContain("shop.example");
    expect(html).toContain("Shopping");
    expect(html).not.toContain("https://www.shop");
  });

  it("says a page is gone, with the site beside the date", () => {
    const html = card({ links: [{ ...link, state: "gone", picture: null }] });
    expect(html).toContain("This page is gone. Its words are still here.");
    expect(html).toContain("shop.example");
    expect(html).not.toContain("<img");
  });

  it("keeps the user's words first and their own photo over the page's picture", () => {
    const words = card({ excerpt: `For the trip ${URL}` });
    expect(words).toContain("For the trip");
    expect(words).toContain("links%2Fa.webp");
    expect(words).not.toContain("aspect-video");
    const photo = card({ images: ["attachments/mine.webp"] });
    expect(photo).toContain("attachments%2Fmine.webp");
    expect(photo).not.toContain("links%2Fa.webp");
  });

  it("names a link in a list by its page", () => {
    const html = card({ excerpt: `Trip\n- [ ] ${URL}\n- [ ] milk`, list: { done: 0, total: 2 } });
    expect(html).toContain("Backpack");
    expect(html).toContain("milk");
    expect(html).not.toContain("https://www.shop");
  });

  it("shows the address until the page was opened", () => {
    const html = card({ links: [{ ...link, state: "new", title: null, picture: null }] });
    expect(html).toContain("28l-travel-backpack");
  });
});

describe("LinkPage", () => {
  it("shows the page, a way to open it, and its words when it has some", () => {
    const html = renderToStaticMarkup(<LinkPage link={{ ...link, words: "Forty litres" }} />);
    expect(html).toContain("Fits a cabin.");
    expect(html).toContain(`href="${URL}"`);
    expect(html).toContain("Words on the page");
    expect(renderToStaticMarkup(<LinkPage link={link} />)).not.toContain("Words on the page");
  });
});
