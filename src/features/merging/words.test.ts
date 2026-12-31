import { describe, expect, it } from "vitest";

import type { MergeView } from "@/api/merging";

import { FRESH, noteKey, type Flow } from "./flow";
import { mergedView, mergeView, NEWER, undoFirstView } from "./mergeFixtures";
import { factsOf, footerWords, type FooterWords } from "./words";

const NOW = new Date(2026, 11, 30, 15, 0).getTime();
const AT = new Date(2026, 11, 30, 14, 5).toISOString();

const APPROVED = "Claude Opus approved it";
const PASSED = "1 check passed";
const SIZE = "214 lines added, 96 removed";
const UNDO = "This opens a pull request that undoes it. Nothing changes until you merge that one.";

const live = (state: "live" | "failed" | "none") => ({ state, at: AT, url: null });
const ago = (ms: number) => new Date(NOW - ms).toISOString();
const fresh = () => mergedView({ merged_at: ago(60_000) });
const blocked = (code: string, over: Partial<MergeView> = {}) => mergeView({ blocked: code, can_merge: false, ...over });
const failing = blocked("failing", { checks: { state: "failing", passed: 5, total: 6, failed: ["build"] } });
const undoing = mergeView({ review: null, undoes: { number: 200, was_live: true }, warnings: ["undo"] });

type Row = [string, MergeView, Partial<Flow>, FooterWords, string[], string[]];

const usual = [APPROVED, PASSED, SIZE];

const ROWS: Row[] = [
  ["ready", mergeView(), {}, { tone: "quiet" }, [], usual],
  [
    "asked",
    mergeView({ review: null, checks: { state: "none", passed: 0, total: 0, failed: [] }, additions: 4775, deletions: 12, warnings: ["protected", "unreviewed", "no_checks", "large"] }),
    { press: "asked" },
    {
      tone: "warn",
      lead: "Marked as protected. Nobody reviewed it. No checks ran. Large: 4,775 new lines.",
      text: "Goes into main and live by itself, in about 2 minutes.",
    },
    ["Marked as protected", "Nobody reviewed it", "No checks ran", "Large: 4,775 new lines"],
    [],
  ],
  [
    "asked, deployed by hand",
    mergeView({ deploys: { by_itself: false, minutes: null }, additions: 1, deletions: 0 }),
    { press: "asked" },
    { tone: "warn", lead: "", text: "Goes into main. Nothing goes live until you deploy it." },
    [],
    [APPROVED, PASSED, "1 line added, 0 removed"],
  ],
  [
    "checks running",
    blocked("running", { checks: { state: "running", passed: 0, total: 1, failed: [] } }),
    {},
    { tone: "quiet" },
    [],
    [APPROVED, "Checks are running", SIZE],
  ],
  ["looking", mergeView(), { press: "looking" }, { tone: "warn", lead: "GitHub stopped answering." }, [], usual],
  [
    "can't tell",
    mergeView(),
    { outcome: { kind: "unknown" } },
    { tone: "warn", lead: "Still can't tell.", text: "Look on GitHub before you press again." },
    [],
    usual,
  ],
  ["nothing merged", mergeView(), { outcome: { kind: "offline", answering: false } }, { tone: "warn", lead: "Nothing was merged." }, [], usual],
  [
    "nothing merged, GitHub back",
    mergeView(),
    { outcome: { kind: "offline", answering: true } },
    { tone: "warn", lead: "Nothing was merged.", text: "GitHub is answering again." },
    [],
    usual,
  ],
  [
    "changed",
    mergeView({ head_sha: NEWER }),
    { outcome: { kind: "changed", overtaken: false }, changed: { fresh: [], reviewStale: true } },
    { tone: "warn", lead: "It changed since you opened this.", text: "Have another look." },
    ["Reviewed before the last change"],
    [PASSED, SIZE],
  ],
  [
    "changed under the press",
    mergeView({ head_sha: NEWER }),
    { outcome: { kind: "changed", overtaken: true } },
    { tone: "warn", lead: "Nothing was merged. It changed since you opened this.", text: "Have another look." },
    [],
    usual,
  ],
  [
    "a check failed",
    failing,
    {},
    { tone: "err", lead: "build failed.", text: "It can't be merged until that passes." },
    ["build failed"],
    [APPROVED, SIZE],
  ],
  [
    "conflict",
    blocked("conflict"),
    {},
    { tone: "warn", lead: "It no longer fits main.", text: "Another change touched the same lines." },
    [],
    usual,
  ],
  [
    "changes asked for",
    blocked("changes_requested", { review: { verdict: "request_changes", by: "Gemini" } }),
    {},
    { tone: "warn", lead: "The review asked for changes.", text: "It can't be merged until that is settled." },
    ["The review asked for changes"],
    [PASSED, SIZE],
  ],
  [
    "refused",
    mergeView({ refused: "The branch must be up to date." }),
    {},
    { tone: "warn", lead: "GitHub said no. Nothing was merged.", text: "The branch must be up to date." },
    [],
    usual,
  ],
  [
    "an undo",
    undoing,
    {},
    { tone: "quiet", text: "The change stays live until you merge this." },
    [],
    ["Not reviewed: it only undoes #200", PASSED, SIZE],
  ],
  ["waiting", fresh(), {}, { tone: "busy", lead: "Merged.", text: "It goes live in about 2 minutes. You can close this." }, [], usual],
  [
    "waiting, merge found by looking",
    fresh(),
    { outcome: { kind: "lost" } },
    { tone: "busy", lead: "It was merged.", text: "It goes live in about 2 minutes. You can close this." },
    [],
    usual,
  ],
  ["live", mergedView({ live: live("live") }), {}, { tone: "good", lead: "Live since 14:05" }, [], usual],
  [
    "did not go live",
    mergedView({ live: live("failed") }),
    {},
    { tone: "err", lead: "Merged, but it did not go live.", text: "The version from before is still up." },
    [],
    usual,
  ],
  [
    "none, by hand",
    mergedView({ live: live("none"), deploys: { by_itself: false, minutes: null } }),
    {},
    { tone: "good", lead: "Merged.", text: "Nothing goes live until you deploy it." },
    [],
    usual,
  ],
  [
    "none, no deploy",
    mergedView({ live: live("none") }),
    {},
    { tone: "good", lead: "Merged.", text: "No deploy started." },
    [],
    usual,
  ],
  ["take back asked", mergedView({ live: live("live") }), { press: "undoAsked" }, { tone: "quiet", text: UNDO }, [], usual],
  [
    "note left",
    failing,
    { noted: noteKey(failing) },
    { tone: "good", lead: "Note left.", text: "The next Claude session on Recipe box reads it." },
    ["build failed"],
    [APPROVED, SIZE],
  ],
  [
    "note asked",
    failing,
    { press: "noteAsked" },
    {
      tone: "quiet",
      text: "The next Claude session on Recipe box will read this:",
      quote: 'The check "build" fails on recipes#214. Fix it and tell me when it passes.',
    },
    ["build failed"],
    [APPROVED, SIZE],
  ],
];

describe("the words of each state", () => {
  it.each(ROWS)("%s", (_name, view, over, footer, warnings, checked) => {
    const flow: Flow = { ...FRESH, view, ...over };
    expect(footerWords(flow, NOW)).toEqual(footer);
    const facts = factsOf(view, flow.changed);
    expect(facts.warnings.map((f) => f.text)).toEqual(warnings);
    expect(facts.checked.map((f) => f.text)).toEqual(checked);
  });
});

describe("how long it has been going live", () => {
  const said = (merged: number) => {
    const { lead, text } = footerWords({ ...FRESH, view: mergedView({ merged_at: ago(merged) }) }, NOW);
    return `${lead ?? ""} ${text ?? ""}`;
  };

  it.each([
    ["just under 2 minutes", 119_000, "It goes live in about 2 minutes"],
    ["just over 2 minutes", 121_000, "Going live. This is taking longer than usual."],
    ["past the server's limit", 8 * 86_400_000, "Merged. Not seen live yet."],
  ])("%s", (_name, merged, words) => {
    expect(said(merged)).toContain(words);
    if (merged > 120_000) expect(said(merged)).not.toContain("in about");
  });
});

describe("nulls in the view", () => {
  it.each([
    ["both line counts", { additions: null, deletions: null }],
    ["the added lines", { additions: null }],
    ["the removed lines", { deletions: null }],
  ])("leaves the size out without %s", (_name, over) => {
    const { warnings, checked } = factsOf(mergeView(over as unknown as Partial<MergeView>), null);
    expect([...warnings, ...checked].map((f) => f.text)).toEqual([APPROVED, PASSED]);
  });

  it("words the undo's first view", () => {
    const view = undoFirstView();
    const facts = factsOf(view, null);
    const footer = footerWords({ ...FRESH, view }, NOW);
    expect(facts.checked.map((f) => f.text)).toEqual(["Not reviewed: it only undoes #214", "Checks are running"]);
    expect(facts.warnings).toEqual([]);
    expect(JSON.stringify([facts, footer])).not.toMatch(/null|undefined|NaN|added|removed/);
  });
});
