// @vitest-environment happy-dom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

vi.mock("@/api/backlog", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/api/backlog")>()),
  getBacklogItem: vi.fn(),
  getItemCard: vi.fn(),
  listBacklog: vi.fn(() => Promise.resolve([])),
}));
vi.mock("@/features/merging/useMerging", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/features/merging/useMerging")>()),
  useMergeFlow: vi.fn(),
  readMerge: vi.fn(),
}));
vi.mock("@/lib/liveStream", () => ({ listen: () => () => undefined, isConnected: () => false }));

import { getBacklogItem, getItemCard, type BacklogItem } from "@/api/backlog";
import type { ProjectCard } from "@/api/projects";
import { TooltipProvider } from "@/components/ui/tooltip";
import { FRESH } from "@/features/merging/flow";
import { mergedView } from "@/features/merging/mergeFixtures";
import { useMergeFlow } from "@/features/merging/useMerging";
import { useNavStore } from "@/store/navStore";

import { CardSheet } from "./CardSheet";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const SENTENCE = "The jar list now sorts by expiry date.";
const CARD = {
  id: "item:c1",
  kind: "item",
  title: "Sort the jars",
  stage: "done",
  next: "Done",
  repo: null,
  pr_url: null,
  plan_id: null,
  merges: true,
  result: { changed: SENTENCE, checks: [], before: null, after: null, at: "2030-06-01T00:00:00Z" },
} as unknown as ProjectCard;
const ITEM = { id: "c1", type: "idea", status: "done", title: "Sort the jars", summary: "", why: "", repos: [], sources: [], source: "console", rank: null, created_at: "2030-05-01T00:00:00Z" };

let host: HTMLDivElement;
let root: Root;
const panel = () => document.body.querySelector('[data-slot="detail-panel"]')?.textContent ?? "";

beforeEach(() => {
  vi.mocked(getBacklogItem).mockResolvedValue(ITEM as unknown as BacklogItem);
  useNavStore.setState((s) => ({ hub: "work", view: { ...s.view, work: "now" }, open: {}, sheet: { "work:now": { kind: "backlog", id: "c1" } } }));
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
});

it.each([
  ["loading", { view: null, failed: false }, false],
  ["failed to load", { view: null, failed: true }, true],
  ["loaded", { view: mergedView({ card_id: "item:c1", title: "Sort the jars" }), failed: false }, true],
])("says what changed on a card merged from the console, its merge %s", async (_, flow, said) => {
  vi.mocked(getItemCard).mockResolvedValue(CARD);
  vi.mocked(useMergeFlow).mockReturnValue({ ...FRESH, ...flow });
  await act(async () => {
    root.render(
      <TooltipProvider>
        <CardSheet view="work:now" cards={null} onChanged={() => undefined} />
      </TooltipProvider>,
    );
  });
  await act(async () => undefined);
  expect(panel().includes(SENTENCE)).toBe(said);
});
