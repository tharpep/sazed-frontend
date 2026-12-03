import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import type { Note } from "@/api/notes";
import { ImageTextFold } from "./ImageTextFold";
import { NoteCard } from "./NoteCard";
import { imageTextToAdd, withImageText } from "./noteEdit";
import { imageTitle } from "./preview";

const NOW = new Date(2026, 11, 2, 12, 0);
const IMAGE = "attachments/2026-12/abc12345-1.webp";

function note(over: Partial<Note>): Note {
  return {
    path: "notes/Food/r.md",
    folder: "notes",
    title: "r",
    time: new Date(2026, 10, 1).toISOString(),
    source: null,
    excerpt: "",
    match: null,
    topic: "Food",
    filed: null,
    pinned: false,
    list: null,
    images: [IMAGE],
    ...over,
  };
}

function card(n: Note): string {
  return renderToStaticMarkup(createElement(NoteCard, { note: n, now: NOW, onOpen: () => {}, onMove: () => {} }));
}

describe("imageTitle", () => {
  it("is the first non-empty line, trimmed", () => {
    expect(imageTitle("\n  MILK 2.49 \nA till receipt.")).toBe("MILK 2.49");
    expect(imageTitle(null)).toBe("");
    expect(imageTitle(undefined)).toBe("");
    expect(imageTitle(" \n ")).toBe("");
  });
});

describe("an image-only card", () => {
  it("shows the first line of the image text under the cover, clamped to two lines", () => {
    const html = card(note({ image_text: "\nMILK 2.49\nA till receipt." }));
    expect(html).toContain('line-clamp-2 break-words font-medium text-ink">MILK 2.49</span>');
    expect(html).not.toContain("A till receipt.");
  });

  it("shows no title without image text", () => {
    expect(card(note({ image_text: null }))).not.toContain("font-medium text-ink");
  });

  it("keeps a card with text on its own title", () => {
    const html = card(note({ excerpt: "Shopping", image_text: "MILK 2.49" }));
    expect(html).toContain("Shopping");
    expect(html).not.toContain("MILK 2.49");
  });
});

describe("imageTextToAdd", () => {
  it("offers the image text until the body holds it", () => {
    expect(imageTextToAdd("Shopping", " MILK 2.49 ")).toBe("MILK 2.49");
    expect(imageTextToAdd(withImageText("Shopping", "MILK 2.49"), "MILK 2.49")).toBe("");
    expect(imageTextToAdd("Shopping", null)).toBe("");
    expect(imageTextToAdd("Shopping", "  ")).toBe("");
  });
});

describe("withImageText", () => {
  it("appends the text after a blank line, or stands alone on an empty body", () => {
    expect(withImageText("Shopping\n", " MILK 2.49\n")).toBe("Shopping\n\nMILK 2.49");
    expect(withImageText(`![](/${IMAGE})`, "MILK")).toBe(`![](/${IMAGE})\n\nMILK`);
    expect(withImageText("", "MILK")).toBe("MILK");
  });
});

describe("ImageTextFold", () => {
  it("is titled Text in the image", () => {
    const html = renderToStaticMarkup(
      createElement(ImageTextFold, { text: "MILK 2.49", canAdd: true, busy: false, onAdd: () => {} })
    );
    expect(html).toContain("Text in the image");
  });
});
