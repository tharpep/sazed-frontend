// @vitest-environment happy-dom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/api/board", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/api/board")>()),
  getBoard: vi.fn(),
}));
vi.mock("@/api/backlog", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/api/backlog")>()),
  getBacklogItem: vi.fn(),
  getItemCard: vi.fn(),
  listBacklog: vi.fn(() => Promise.resolve([])),
}));
vi.mock("@/lib/liveStream", () => ({ listen: () => () => undefined, isConnected: () => false }));

import { getBacklogItem, getItemCard, type BacklogItem } from "@/api/backlog";
import { getBoard, type Board } from "@/api/board";
import { TooltipProvider } from "@/components/ui/tooltip";
import { useNavStore } from "@/store/navStore";

import { BacklogPage } from "./BacklogPage";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const SENTENCE = "The jar list now sorts by expiry date.";
const CARD = { id: "item:c1", kind: "item", title: "Sort the jars", stage: "done", next: "Done", repo: null, pr_url: null, plan_id: null };
const RESULT = { changed: SENTENCE, checks: [], before: null, after: null, at: "2030-06-01T00:00:00Z" };
const ITEM = {
  id: "c1",
  type: "idea",
  status: "done",
  title: "Sort the jars",
  summary: "Jars come out in any order today.",
  why: "",
  repos: [],
  sources: [],
  source: "console",
  rank: null,
  created_at: "2030-05-01T00:00:00Z",
} as unknown as BacklogItem;

let host: HTMLDivElement;
let root: Root;

beforeEach(() => {
  vi.mocked(getBacklogItem).mockResolvedValue(ITEM);
  vi.mocked(getItemCard).mockResolvedValue({ ...CARD, result: RESULT } as unknown as Awaited<ReturnType<typeof getItemCard>>);
  useNavStore.setState((s) => ({ hub: "work", view: { ...s.view, work: "board" }, open: { "work:board": { kind: "backlog", id: "c1" } }, sheet: {} }));
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
});

describe("a finished card opened on the Board page", () => {
  it.each([
    ["the board lists it without a result", [CARD]],
    ["the board no longer lists it", []],
  ])("says what changed when %s", async (_, cards) => {
    vi.mocked(getBoard).mockResolvedValue({ stages: [], counts: { inbox: 0, next: 0, doing: 0, needs_me: 0, done: cards.length }, cards } as unknown as Board);
    await act(async () => {
      root.render(
        <TooltipProvider>
          <BacklogPage />
        </TooltipProvider>,
      );
    });
    await act(async () => undefined);
    expect(getItemCard).toHaveBeenCalledWith("c1");
    expect(document.body.querySelector('[data-slot="detail-panel"]')?.textContent).toContain(SENTENCE);
  });

  it("keeps none of the card's old facts once it is dismissed and off the board", async () => {
    vi.mocked(getBacklogItem).mockResolvedValue({ ...ITEM, status: "dismissed" } as BacklogItem);
    vi.mocked(getBoard).mockResolvedValue({ stages: [], counts: { inbox: 0, next: 0, doing: 0, needs_me: 0, done: 0 }, cards: [] } as unknown as Board);
    await act(async () => {
      root.render(
        <TooltipProvider>
          <BacklogPage />
        </TooltipProvider>,
      );
    });
    await act(async () => undefined);
    const panel = document.body.querySelector('[data-slot="detail-panel"]');
    expect(panel?.textContent).toContain("Sort the jars");
    expect(panel?.textContent).not.toContain(SENTENCE);
  });
});
