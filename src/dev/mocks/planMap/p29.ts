import type { MapCard } from "@/api/plans";

import { serveMap, type DraftStop, type MockPlan } from "./model";

const stop = (n: number, title: string, card: MapCard, sub?: string): DraftStop => ({
  id: `s${n}`,
  lane: "slices",
  title,
  ...(sub ? { sub } : {}),
  links: [`section:s${n}`],
  cards: [card],
});

const stops: DraftStop[] = [
  stop(1, "1. Computed tier", { id: "item:9a05a113-1413-448b-8612-a3af84e88827", title: "Projects carry a computed Active or Parked tier", stage: "done" }),
  stop(2, "2. Card tier and Next", { id: "item:e6009033-9e68-49c4-a460-f7258baedee1", title: "Next shows only ready cards", stage: "done" }),
  stop(3, "3. Also affects", { id: "item:b0540d80-2037-4f14-81ad-32edc5934e9e", title: "Cards link the other projects they affect", stage: "next" }, "next up"),
  stop(4, "4. The console", { id: "item:498482ac-6bcc-4a8e-bb69-91a797c1dde9", title: "Console folds parked projects and unready cards", stage: "done" }),
  stop(5, "5. Agents see it", { id: "item:bb65d843-24d1-414c-9c1a-4003c0be45f9", title: "Gateway board tools read tier and ready", stage: "next" }),
  stop(6, "6. Brief and skill", { id: "item:a5d859cf-2670-46c8-95be-f5a4da008dd9", title: "Board brief skips parked projects", stage: "done" }),
  stop(7, "7. Consolidate overlaps", { id: "item:40d3a89b-44af-4385-b655-ec8984f04825", title: "Merge duplicate cards across projects", stage: "done" }),
];

const lanes = [{ id: "slices", name: "Slices", sub: "one PR each" }];

const edges = [
  { from: "s1", to: "s2" },
  { from: "s3", to: "s5" },
  { from: "s4", to: "s5" },
];

const SECTION_TEXT: Record<string, string> = {
  s1: "The board rollup computes Active or Parked for each project from timestamps it already has.",
  s2: "Cards park with their project, and Next lists only ready cards.",
  s3: "A card names the other projects it affects, so it stays active when one of them is.",
  s4: "The console folds parked projects and unready cards.",
  s5: "The gateway's board tools read tier and ready.",
  s6: "The board brief and its skill skip parked projects.",
  s7: "Duplicate cards across projects merge into one.",
};

export const p29Plan: MockPlan = {
  slug: "p29-active-parked",
  title: "Plan 29: Active and parked",
  state: "active",
  version: 3,
  updated: "map patched today · text saved 10 days ago",
  sections: Object.fromEntries(stops.map((s, i) => [s.id, { title: s.title, text: SECTION_TEXT[`s${i + 1}`] }])),
  map: serveMap(lanes, stops, edges),
};
