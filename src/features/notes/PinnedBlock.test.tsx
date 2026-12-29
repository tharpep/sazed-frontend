import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";

import type { Note } from "@/api/notes";
import { PinnedBlock } from "./PinnedBlock";

const URL = "https://www.shop.example/bag";

it("names a pinned list's links by their pages", () => {
  const note: Note = {
    path: "notes/Shopping/list.md",
    folder: "notes",
    title: "Shopping",
    time: "2026-12-28T12:00:00Z",
    source: null,
    excerpt: `Shopping\n- [ ] ${URL}\n- [ ] milk`,
    match: null,
    topic: "Shopping",
    filed: null,
    pinned: true,
    list: { done: 0, total: 2 },
    links: [{ url: URL, state: "ok", title: "Backpack", line: null, picture: null, has_words: false }],
  };
  const html = renderToStaticMarkup(<PinnedBlock notes={[note]} onOpen={() => {}} onNewList={() => {}} />);
  expect(html).toContain("Backpack, milk");
});
