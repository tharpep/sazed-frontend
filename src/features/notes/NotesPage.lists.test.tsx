// @vitest-environment happy-dom
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/api/lists", () => ({
  getLists: vi.fn(),
  newList: vi.fn(),
  changeList: vi.fn(),
  answerAsk: vi.fn(),
  askFact: vi.fn(),
  tryAgain: vi.fn(),
  pasteWords: vi.fn(),
  lookSoon: vi.fn(),
  takeBackList: vi.fn(),
}));

vi.mock("@/api/notes", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/api/notes")>()),
  listNotes: vi.fn(),
  listTopics: vi.fn(),
  readNote: vi.fn(),
  saveNote: vi.fn(),
  markNote: vi.fn(),
}));

import { listNotes, listTopics, markNote, readNote, saveNote, type FullNote, type MarkedNote, type Note } from "@/api/notes";
import { all, errands } from "@/features/lists/listFixtures";
import { ListsPage } from "@/features/lists/ListsPage";
import { hasButton, hasLabel, installLists, serve, tap } from "@/features/lists/listsHarness";
import { advance, panel, render } from "@/features/projects/map/mapHarness";
import { useNavStore } from "@/store/navStore";

import { NotesPage } from "./NotesPage";
import { clearNoteRequest, requestNote } from "./noteRequest";

const ERRANDS = "aaaaaaaaaaaa";
const PATH = "notes/home/aaaaaaaaaaaa.md";
const TEXT = "# Errands\n\n- [ ] Buy stamps\n- [ ] Fix the bike";

installLists();

const note = (over: Partial<Note> = {}): Note => ({
  path: PATH,
  folder: "notes",
  title: "Errands",
  time: "2027-01-08T12:00:00Z",
  source: "console",
  excerpt: TEXT,
  match: null,
  topic: "home",
  filed: null,
  pinned: false,
  list: { done: 0, total: 2 },
  list_id: ERRANDS,
  ...over,
});

const full = (over: Partial<FullNote> = {}) => ({ ...note(), text: TEXT, version: "v1", ...over }) as FullNote;

function Library() {
  const view = useNavStore((s) => s.view.library);
  return view === "lists" ? <ListsPage /> : <NotesPage />;
}

async function notes(wall: Note[] = [], pinned: Note[] = []) {
  vi.mocked(listNotes).mockImplementation(async (query) => {
    const found = query?.pinned ? pinned : wall;
    return { notes: found, total: found.length };
  });
  serve(all([errands()]));
  useNavStore.getState().go("library", "notes");
  await render(<Library />);
  await advance(500);
}

function expectOnList() {
  expect(useNavStore.getState()).toMatchObject({ hub: "library", view: { library: "lists" }, open: { "library:lists": { kind: "list", id: ERRANDS } } });
  expect(document.querySelector("h1")?.textContent).toBe("Errands");
}

beforeEach(() => {
  clearNoteRequest();
  vi.mocked(listTopics).mockResolvedValue({ topics: [], unfiled: 0 });
  vi.mocked(readNote).mockReset().mockResolvedValue(full());
  vi.mocked(saveNote).mockReset();
  vi.mocked(markNote).mockReset();
});

describe("a list tapped in Notes", () => {
  it("opens in Lists from the wall", async () => {
    await notes([note()]);
    await tap(/Fix the bike/);
    expectOnList();
    expect(readNote).not.toHaveBeenCalled();
  });

  it("opens in Lists from the pinned block", async () => {
    await notes([], [note({ pinned: true })]);
    await tap(/^Errands/);
    expectOnList();
  });
});

describe("a list note's sheet", () => {
  it("shows the note as text and opens the list", async () => {
    await notes();
    requestNote(PATH);
    await advance(500);
    expect(panel()?.textContent).toContain("Buy stamps");
    expect([...panel()!.querySelectorAll('input[type="checkbox"]')].every((box) => box.hasAttribute("disabled"))).toBe(true);
    await tap("Open the list");
    expectOnList();
  });
});

describe("making a list from Notes", () => {
  it("turns the note's lines into items and ends on the list", async () => {
    const plain = "Errands\nBuy stamps\nFix the bike";
    const listed = "Errands\n- [ ] Buy stamps\n- [ ] Fix the bike";
    vi.mocked(readNote).mockImplementation(async () => (vi.mocked(markNote).mock.calls.length ? full({ text: listed }) : full({ text: plain, list: null, list_id: null })));
    vi.mocked(saveNote).mockResolvedValue({ version: "v2" } as Awaited<ReturnType<typeof saveNote>>);
    vi.mocked(markNote).mockResolvedValue({ pinned: false, list: { done: 0, total: 2 }, back_on: null, version: "v3" } as unknown as MarkedNote);
    await notes();
    requestNote(PATH);
    await advance(500);
    expect(hasButton("Open the list")).toBe(false);
    await tap("Make this a list");
    expect(saveNote).toHaveBeenCalledWith(PATH, listed, "v1");
    expect(markNote).toHaveBeenCalledWith(PATH, { list: true });
    expectOnList();
  });

  it("starts a new list on the Lists page", async () => {
    await notes();
    await tap(/Start a list/);
    expect(useNavStore.getState().view.library).toBe("lists");
    expect(hasLabel("Name this list")).toBe(true);
  });
});
