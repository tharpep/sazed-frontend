import { describe, expect, it } from "vitest";

import type { Wait } from "@/api/projects";

import { wait } from "./map/mapFixtures";
import { splitWaits, waitWords } from "./waits";

describe("the words for a wait", () => {
  it.each<[Wait["kind"], string | null, string]>([
    ["merge", null, "Merge it"],
    ["answer", null, "Answer it"],
    ["hand", null, "By hand, nobody else can"],
    ["say", "a rain gauge", "a rain gauge"],
    ["plan", null, "Read the plan and say yes"],
  ])("are those of its kind: %s", (kind, text, words) => {
    expect(waitWords(wait({ kind, text }))).toBe(words);
  });
});

describe("the words for a kind it does not know", () => {
  const unknown = (text: string | null) => waitWords(wait({ kind: "rehearse" as never, text }));

  it("are the wait's text, or nothing", () => {
    expect(unknown("a rain gauge")).toBe("a rain gauge");
    expect(unknown(null) || "").toBe("");
  });
});

describe("the split", () => {
  it("puts plans apart from what waits, keeping the order given", () => {
    const merge = wait({ card_id: "item:a" });
    const early = wait({ kind: "plan", card_id: "item:b" });
    const answer = wait({ kind: "answer", card_id: "item:c" });
    const hand = wait({ kind: "hand", card_id: "item:d" });
    const say = wait({ kind: "say", card_id: null, step: "rain", text: "a rain gauge" });
    const late = wait({ kind: "plan", card_id: "item:e" });

    const split = Object.values(splitWaits([merge, early, answer, hand, say, late]));

    expect(split).toEqual(
      expect.arrayContaining([
        [merge, answer, hand, say],
        [early, late],
      ]),
    );
  });
});
