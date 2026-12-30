import { describe, expect, it } from "vitest";

import type { Note } from "@/api/notes";

import { notesBack } from "./notesBack";

const note = (over: Partial<Note>): Note => ({
  path: "inbox/n.md",
  folder: "inbox",
  title: "From the service",
  time: "2026-12-20T12:00:00Z",
  source: null,
  excerpt: "Soup with peppers\nHalf the salt",
  match: null,
  topic: null,
  filed: null,
  pinned: false,
  list: null,
  back_on: "2027-01-02",
  ...over,
});
const only = (over: Partial<Note>) => notesBack([note(over)])[0];

describe("notesBack", () => {
  it("takes only notes with a date, keyed by their path", () => {
    expect(notesBack([note({}), note({ path: "inbox/plain.md", back_on: null })])).toEqual([
      {
        kind: "note",
        key: "note:inbox/n.md",
        path: "inbox/n.md",
        title: "Soup with peppers",
        excerpt: "Half the salt",
        saved: "2026-12-20",
        on: "2027-01-02",
      },
    ]);
  });

  it("names a saved link by its page and a photo by its words", () => {
    const url = "https://example.com/a-warm-lamp";
    const link = { url, state: "ok", title: "A warm lamp", line: null, picture: null } as unknown as NonNullable<Note["links"]>[number];
    expect(only({ excerpt: url, links: [link] })).toMatchObject({ title: "A warm lamp", excerpt: "" });
    expect(only({ excerpt: "", images: ["a.webp"], image_text: "\nFerry times\n9:40" }).title).toBe("Ferry times");
    expect(only({ excerpt: "", images: ["a.webp"], image_text: null }).title).toBe("A photo");
  });

  it("uses the service's shortened title for a very long first line", () => {
    expect(only({ excerpt: "word ".repeat(60) }).title).toBe("From the service");
  });
});
