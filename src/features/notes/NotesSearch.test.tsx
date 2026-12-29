import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import type { Note } from "@/api/notes";
import { NoteHits } from "./NotesSearch";

const HIT: Note = {
  path: "notes/Trips/a.md",
  folder: "notes",
  title: "Trips",
  time: "2026-12-01T10:00:00Z",
  source: null,
  excerpt: "",
  match: "Berlin hotels in May",
  marks: ["Berlin", "hotels"],
  topic: "Travel",
  filed: null,
  pinned: false,
  list: null,
};

function render(notes: Note[], close = false): string {
  return renderToStaticMarkup(
    <NoteHits q="hotel berlin" notes={notes} total={notes.length} close={close} onOpen={() => undefined} />
  );
}

const text = (html: string) => html.replace(/<[^>]+>/g, "");
const marked = (html: string) => [...html.matchAll(/<mark[^>]*>([^<]*)<\/mark>/g)].map((m) => m[1]);

describe("NoteHits", () => {
  it("shows the title, the line with each word marked, and the topic", () => {
    const html = render([HIT, { ...HIT, path: "b" }]);
    expect(text(html)).toContain("2 of your notes match hotel berlin, best match first.");
    expect(text(html)).toContain("TripsBerlin hotels in May");
    expect(text(html)).toContain("Travel");
    expect(marked(html).slice(0, 2)).toEqual(["Berlin", "hotels"]);
  });

  it("says when the notes are only the closest", () => {
    expect(text(render([HIT], true))).toContain("No note here has every word of hotel berlin. This is the closest.");
  });

  it("says which notes are close in meaning, and marks nothing in them", () => {
    const near = { ...HIT, match: "a travel backpack", marks: [], near: true, match_from_page: true };
    const html = render([near, { ...HIT, path: "b" }]);
    expect(text(html)).toContain("2 notes, best match first.");
    expect(text(html).match(/close in meaning/g)).toHaveLength(1);
    expect(text(html)).not.toContain("on the page it links to");
    expect(marked(html)).toEqual(["Berlin", "hotels"]);
    expect(text(render([near]))).toContain("1 note.");
  });

  it("marks the whole search and claims no order for an older notes service", () => {
    const old = { ...HIT, marks: undefined, match: "a hotel berlin list" };
    const html = render([old, { ...old, path: "b" }]);
    expect(marked(html)[0]).toBe("hotel berlin");
    expect(text(html)).not.toContain("best match");
  });
});
