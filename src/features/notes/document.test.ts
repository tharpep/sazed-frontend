import { describe, expect, it } from "vitest";

import { askText, canMerge, cleanTitle, copiedText, mergeTitle, noteDocument, noteText, oldestFirst, type DocNote } from "./document";

function note(over: Partial<DocNote> = {}): DocNote {
  return { path: "inbox/a.md", folder: "inbox", title: "A", time: "2026-11-02T09:00:00Z", body: "a body", ...over };
}

const IMAGE = "![](/attachments/2026-11/abcdefgh-1.jpg)";

describe("noteDocument", () => {
  it("puts each note under its title and date, split by rules", () => {
    const doc = noteDocument("Thor", [note(), note({ path: "inbox/b.md", title: "B", body: "b body" })]);
    expect(doc).toBe("# Thor\n\n## A\n_2026-11-02_\n\na body\n\n---\n\n## B\n_2026-11-02_\n\nb body");
  });

  it("turns image lines into words outside a merge", () => {
    const body = `text\n${IMAGE}`;
    expect(noteDocument("T", [note({ body, image_text: "\nMILK 2.49\nEGGS" })])).toContain("text\n[Image: MILK 2.49]");
    expect(noteDocument("T", [note({ body })])).toContain("text\n[Image]");
  });

  it("keeps image lines for the merge preview", () => {
    expect(noteDocument("T", [note({ body: IMAGE })], true)).toContain(IMAGE);
  });

  it("falls back to the excerpt when a card has no body", () => {
    expect(noteDocument("T", [note({ body: undefined, excerpt: "short" })])).toContain("short");
  });
});

describe("helpers", () => {
  it("orders oldest first", () => {
    const later = note({ path: "inbox/b.md", time: "2026-11-03T00:00:00Z" });
    const earlier = note({ time: "2026-11-01T00:00:00Z" });
    expect(oldestFirst([later, earlier]).map((n) => n.path)).toEqual(["inbox/a.md", "inbox/b.md"]);
  });

  it("titles a merge by topic, else the first note", () => {
    expect(mergeTitle("Thor", [note()])).toBe("Thor");
    expect(mergeTitle(null, [note()])).toBe("A");
  });

  it("merges two or more notes, never an agent's", () => {
    expect(canMerge([note()])).toBe(false);
    expect(canMerge([note(), note({ path: "notes/x/b.md", folder: "notes" })])).toBe(true);
    expect(canMerge([note(), note({ path: "claude/b.md", folder: "claude" })])).toBe(false);
  });

  it("cleans a title the way the service will store it", () => {
    expect(cleanTitle("  two   words \n")).toBe("two words");
    expect(cleanTitle("x".repeat(200))).toHaveLength(120);
  });

  it("words the ask and the copy toast", () => {
    expect(askText("Thor", "doc")).toBe("Here are my notes on Thor:\n\ndoc");
    expect(askText(null, "doc")).toBe("Here are my notes:\n\ndoc");
    expect(copiedText(1)).toBe("Copied 1 note");
    expect(copiedText(3)).toBe("Copied 3 notes");
  });
});

describe("noteText", () => {
  it("is the note's own text, with an image as words", () => {
    const note: DocNote = {
      path: "notes/Thor Pro/a.md",
      folder: "notes",
      title: "Thor Pro",
      time: "2026-12-03T10:02:00Z",
      body: "# Thor Pro\n\n![](/attachments/2026-12/x-1.webp)\nDock arrives Thursday.",
      image_text: "Order 4417\nThursday",
    };
    expect(noteText(note)).toBe("# Thor Pro\n\n[Image: Order 4417]\nDock arrives Thursday.");
  });
});
