import type { MergeView } from "@/api/merging";

export const HEAD = "a".repeat(40);
export const NEWER = "b".repeat(40);

export function mergeView(over: Partial<MergeView> = {}): MergeView {
  return {
    card_id: "item:card-1",
    repo: "someone/recipes",
    number: 214,
    url: "https://example.com/someone/recipes/pull/214",
    title: "The front page shows the soup",
    project: { slug: "recipes", name: "Recipe box" },
    part: null,
    waiting_since: null,
    state: "open",
    head_sha: HEAD,
    changes: ["The front page opens with the soup."],
    try_it: [],
    why: null,
    review: { verdict: "approve", by: "Claude Opus" },
    checks: { state: "passing", passed: 1, total: 1, failed: [] },
    additions: 214,
    deletions: 96,
    warnings: [],
    can_merge: true,
    blocked: null,
    refused: null,
    deploys: { by_itself: true, minutes: 2 },
    merged_at: null,
    live: null,
    undo: null,
    undoes: null,
    next: null,
    left: 0,
    ...over,
  };
}

export const mergedView = (over: Partial<MergeView> = {}) =>
  mergeView({ state: "merged", can_merge: false, live: { state: "waiting", at: null, url: null }, ...over });
