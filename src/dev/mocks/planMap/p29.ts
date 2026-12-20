import { viewMap, type ApiMap, type MapCard, type MockPlan } from "./model";

const stop = (n: number, title: string, card: MapCard, sub?: string) => ({
  id: `s${n}`,
  lane: "slices",
  title,
  ...(sub ? { sub } : {}),
  links: [`section:s${n}`],
  resolved: {
    status: card.stage === "done" ? ("done" as const) : ("next" as const),
    progress: { done: card.stage === "done" ? 1 : 0, total: 1 },
    by_hand: false,
    cards: [card],
  },
});

const api: ApiMap = {
  lanes: [{ id: "slices", name: "Slices", sub: "one PR each" }],
  stops: [
    stop(1, "1. Computed tier", { id: "item:9a05a113-1413-448b-8612-a3af84e88827", title: "Projects carry a computed Active or Parked tier", stage: "done" }),
    stop(2, "2. Card tier and Next", { id: "item:e6009033-9e68-49c4-a460-f7258baedee1", title: "Next shows only ready cards", stage: "done" }),
    stop(3, "3. Also affects", { id: "item:b0540d80-2037-4f14-81ad-32edc5934e9e", title: "Cards link the other projects they affect", stage: "next" }, "next up"),
    stop(4, "4. The console", { id: "item:498482ac-6bcc-4a8e-bb69-91a797c1dde9", title: "Console folds parked projects and unready cards", stage: "done" }),
    stop(5, "5. Agents see it", { id: "item:bb65d843-24d1-414c-9c1a-4003c0be45f9", title: "Gateway board tools read tier and ready", stage: "next" }),
    stop(6, "6. Brief and skill", { id: "item:a5d859cf-2670-46c8-95be-f5a4da008dd9", title: "Board brief skips parked projects", stage: "done" }),
    stop(7, "7. Consolidate overlaps", { id: "item:40d3a89b-44af-4385-b655-ec8984f04825", title: "Merge duplicate cards across projects", stage: "done" }),
  ],
  edges: [
    { from: "s1", to: "s2" },
    { from: "s3", to: "s5" },
    { from: "s4", to: "s5" },
  ],
  problems: [],
};

export const p29Plan: MockPlan = {
  slug: "p29-active-parked",
  title: "Plan 29: Active and parked",
  state: "active",
  version: 3,
  updated: "map patched 2026-12-20 · text saved 2026-12-09",
  sections: {},
  map: viewMap(api),
};
