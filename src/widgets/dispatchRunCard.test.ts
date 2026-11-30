import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import * as cards from "@/mock/cardSamples";
import * as samples from "@/mock/dispatchSamples";

import { getWidget } from "./catalog";
import { DispatchRunWidget, groupOf, HEIGHT_CAP, LOOSE, lowerRows, nextLine, shed } from "./DispatchRunWidget";
import { NeedsYouWidget, needsAnswer, needsCounts, needsParts } from "./NeedsYouWidget";

const schema = getWidget("DispatchRunWidget")!.props;
const text = (html: string) => html.replace(/<[^>]+>/g, "");
const all = [samples.dispatchRunning, samples.dispatchEmpty, samples.dispatchAsking, samples.dispatchFailed, samples.dispatchFinished, samples.dispatchOversized];

describe("DispatchRunWidget props", () => {
  it("parse every sample, the empty plan included", () => {
    for (const s of all) expect(schema.safeParse(s).success).toBe(true);
  });

  it("parse a raw plan detail as Sazed sends it, rows and steps included", () => {
    const raw = {
      plan: "p",
      repo: "tharpep/x",
      base: "main",
      host: "ct110",
      updated_at: "2026-11-22T21:56:50+00:00",
      tasks_total: 1,
      states: { succeeded: 1 },
      phases: { landed: 1 },
      now: "2026-11-27T03:23:51+00:00",
      tasks: [
        {
          id: "a",
          goal: "Do a thing.",
          owns: ["src/a.ts"],
          depends_on: [],
          profile: "builder",
          model: "sonnet",
          latest: { plan: "p", task: "a", ts: 1, state: "succeeded", phase: "landed", line: "landed", ref: null, cost_usd: 0.4, session: null, meta: {}, received_at: "2026-11-22T22:04:38+00:00" },
          rows: [],
          steps: [{ ts: 1, seq: 1, kind: "tool", tool: "Edit", text: "src/a.ts", error: false, received_at: "2026-11-22T22:04:00+00:00" }],
          tools: 4,
        },
      ],
    };
    expect(schema.safeParse(raw).success).toBe(true);
  });

  it("parse a phase or state word this console does not know, and name it in the answer, not only the tooltip", () => {
    expect(schema.safeParse(samples.dispatchUnknown).success).toBe(true);
    expect(groupOf(samples.dispatchUnknown.tasks[2])).toBe("other");
    const html = renderToStaticMarkup(createElement(DispatchRunWidget, samples.dispatchUnknown));
    expect(text(html)).toContain("2 of 5 landed · 2 shelved1");
    expect(html).toMatch(/border-card-line-2 text-card-ink-2[^>]*>3</);
  });

  it("read a task with no current row, or cleaned without a cancel, as not started", () => {
    expect(groupOf({ id: "t", goal: "g", depends_on: [], latest: null })).toBe("next");
    expect(groupOf({ id: "t", goal: "g", depends_on: [], latest: { state: "failed", phase: "cleaned", line: "" } })).toBe("next");
    expect(groupOf({ id: "t", goal: "g", depends_on: [], latest: { state: "cancelled", phase: "cleaned", line: "" } })).toBe("failed");
    const html = renderToStaticMarkup(createElement(DispatchRunWidget, samples.dispatchUnknown));
    expect(html).toContain("t5: Cleaned after a failure (not started)");
  });

  it("fail a tasks_total that is negative or fractional", () => {
    expect(schema.safeParse({ ...samples.dispatchRunning, tasks_total: -4 }).success).toBe(false);
    expect(schema.safeParse({ ...samples.dispatchRunning, tasks_total: 1.5 }).success).toBe(false);
  });

  it("fail a plan with no tasks list", () => {
    expect(schema.safeParse({ plan: "p", repo: "r", tasks_total: 0 }).success).toBe(false);
  });
});

describe("Dispatch run reading", () => {
  const task = (state: string, phase: string) => ({ id: "t", goal: "g", depends_on: [], latest: { state, phase, line: "" } });

  it("group tasks by the console's rule: phase first, run state where it says more", () => {
    expect(groupOf({ id: "t", goal: "g", depends_on: [], latest: null })).toBe("next");
    expect(groupOf(task("running", "running"))).toBe("working");
    expect(groupOf(task("needs_input", "waiting"))).toBe("asking");
    expect(groupOf(task("succeeded", "done"))).toBe("landing");
    expect(groupOf(task("succeeded", "landed"))).toBe("landed");
    expect(groupOf(task("timed_out", "failed"))).toBe("failed");
    expect(groupOf(task("failed", "conflict"))).toBe("failed");
  });

  it("say which task is next and what it waits on", () => {
    const groups = new Map(samples.dispatchRunning.tasks.map((t) => [t.id, groupOf(t)]));
    expect(nextLine(samples.dispatchRunning.tasks, groups)).toBe("Next: t6 after t3 and t4 land");
    const finished = new Map(samples.dispatchFinished.tasks.map((t) => [t.id, groupOf(t)]));
    expect(nextLine(samples.dispatchFinished.tasks, finished)).toBeNull();
  });

  it("answer with landed of total and the other counts", () => {
    const html = renderToStaticMarkup(createElement(DispatchRunWidget, samples.dispatchRunning));
    expect(html).toContain("2 of 6 landed");
    expect(html).toContain("2 working · 1 asking");
    expect(html).toContain("t5 asks: Backfill all runs or the last 30 days?");
    expect(html).toContain('href="https://sazed.tail77c590.ts.net/?open=dispatch:one-stack-seam-5"');
  });

  it("link only the ?open=dispatch:<plan> shape, and draw any other open_url as plain text", () => {
    for (const open_url of ["https://evil.example/", "https://sazed.tail77c590.ts.net/?open=job:abc", "https://sazed.tail77c590.ts.net/?page=home", "https://sazed.tail77c590.ts.net/?open=dispatch:../x", "not a url"]) {
      const html = renderToStaticMarkup(createElement(DispatchRunWidget, { ...samples.dispatchRunning, open_url }));
      expect(html, open_url).not.toContain("<a");
      expect(html).toContain("Open in console (link not shown)");
    }
  });

  it("count against the larger of tasks_total and the listed tasks", () => {
    const html = renderToStaticMarkup(createElement(DispatchRunWidget, { ...samples.dispatchFinished, tasks_total: 1 }));
    expect(html).toContain("3 of 3 landed");
    expect(html).not.toContain("+");
  });

  it("hatch a failed task, so it reads apart from planned without colour", () => {
    const html = renderToStaticMarkup(createElement(DispatchRunWidget, samples.dispatchFailed));
    expect(html).toMatch(/class="[^"]*repeating-linear-gradient[^"]*"[^>]*>1</);
    expect(text(html)).toContain("0 of 1 landed · 1 failed");
  });

  it("shrink the squares and cut the rows to two past 24 tasks", () => {
    const small = (view: typeof samples.dispatchOversized) => (renderToStaticMarkup(createElement(DispatchRunWidget, view)).match(/size-3\.5 rounded-\[3px\]/g) ?? []).length;
    expect(small(samples.dispatchOversized)).toBe(40);
    expect(small({ ...samples.dispatchOversized, tasks: samples.dispatchOversized.tasks.slice(0, 24) })).toBe(0);
    const html = renderToStaticMarkup(createElement(DispatchRunWidget, samples.dispatchOversized));
    expect(html.match(/border-t border-card-line py-1\.5/g)).toHaveLength(2);
    expect(html).toContain("+1 more asking · 8 more working or failed");
  });
});

describe("Dispatch run height budget", () => {
  const groupsOf = (view: typeof samples.dispatchWorst) => new Map(view.tasks.map((t) => [t.id, groupOf(t)]));

  it("give each lower row a fixed budget: 3 rows, 2 past 24 tasks, none while the question is clamped", () => {
    const small = samples.dispatchRunning;
    expect(lowerRows(small.tasks, groupsOf(small), false).shown).toHaveLength(2);
    const big = samples.dispatchWorst;
    expect(lowerRows(big.tasks, groupsOf(big), false).shown).toHaveLength(2);
    expect(lowerRows(big.tasks.slice(0, 24), groupsOf(big), false).shown).toHaveLength(3);
    expect(lowerRows(big.tasks, groupsOf(big), true).shown).toHaveLength(0);
  });

  it("shed rows to the measured fit when the drawn card ran past the cap, still counting them", () => {
    const view = samples.dispatchOversized;
    const rows = lowerRows(view.tasks, groupsOf(view), false, 1);
    expect(rows.shown).toHaveLength(1);
    expect(rows.more).toBe("+1 more asking · 9 more working or failed");
    expect(rows.folded).toBe(true);
    expect(HEIGHT_CAP).toBe(420);
  });

  it("give way over the cap a row at a time, then with the tighter question clamp, then stop", () => {
    expect(shed(LOOSE, HEIGHT_CAP, 3)).toBeNull();
    expect(shed(LOOSE, HEIGHT_CAP + 1, 3)).toEqual({ rows: 2, tight: false });
    expect(shed({ rows: 1, tight: false }, 500, 1)).toEqual({ rows: 0, tight: false });
    expect(shed({ rows: 0, tight: false }, 500, 0)).toEqual({ rows: 0, tight: true });
    expect(shed({ rows: 0, tight: true }, 500, 0)).toBeNull();
  });

  it("clamp the answer tail to one line, so long state words cannot grow the card", () => {
    const html = renderToStaticMarkup(createElement(DispatchRunWidget, samples.dispatchLongWords));
    expect(html).toMatch(/<div class="[^"]*truncate[^"]*">\d+ of 48 landed/);
  });

  it("count every row it hides and fold the next line into one line while clamped", () => {
    const view = samples.dispatchWorst;
    const rows = lowerRows(view.tasks, groupsOf(view), true);
    expect(rows.more).toBe("+7 more asking · 15 working or failed");
    expect(rows.folded).toBe(true);
    expect(rows.next).toMatch(/^Next: task-6-/);
  });
});

describe("Needs you totals", () => {
  const parts = needsParts(cards.needsYouOversized.needs);

  it("count the listed rows when the gateway sends no totals, as before", () => {
    expect(needsAnswer(parts, cards.needsYouOversized)).toBe(needsAnswer(parts));
    expect(needsAnswer(parts)).toBe("1 question, 43 PRs ready to merge, 6 other items");
    expect(renderToStaticMarkup(createElement(NeedsYouWidget, cards.needsYouOversized))).toContain("+39 more · 6 reviewed, 37 no review · 14 not listed");
  });

  it("use the gateway's totals in the headline and the reviewed line when it sends them", () => {
    const view = { ...cards.needsYouOversized, question_total: 3, merge_total: 52, merge_reviewed: 9, working_total: 12 };
    expect(needsAnswer(parts, view)).toBe("3 questions, 52 PRs ready to merge, 9 other items");
    const html = renderToStaticMarkup(createElement(NeedsYouWidget, view));
    expect(html).toContain("+48 more · 9 reviewed, 43 no review · 5 not listed");
    expect(html).toContain("Running: 17");
  });

  it("never say fewer merges or questions than it lists", () => {
    const view = { ...cards.needsYouOversized, question_total: 0, merge_total: 2 };
    expect(needsAnswer(parts, view)).toBe("1 question, 43 PRs ready to merge, 20 other items");
    expect(needsAnswer(parts, { merge_total: 2 })).toBe("1 question, 43 PRs ready to merge, 6 other items");
  });

  it("keep reviewed between 0 and the merge count", () => {
    const html = renderToStaticMarkup(createElement(NeedsYouWidget, { ...cards.needsYouOversized, merge_total: 50, merge_reviewed: 80 }));
    expect(html).toContain("50 reviewed, 0 no review");
    expect(needsCounts(parts, { merge_total: 50, merge_reviewed: 80 }).reviewed).toBe(50);
  });

  it("fail totals that are negative, fractional or past a safe integer", () => {
    const schema = getWidget("NeedsYouWidget")!.props;
    for (const field of ["question_total", "merge_total", "merge_reviewed", "working_total"]) {
      for (const bad of [-1, 45.5, 1e308]) expect(schema.safeParse({ ...cards.needsYouOversized, [field]: bad }).success, `${field} ${bad}`).toBe(false);
      expect(schema.safeParse({ ...cards.needsYouOversized, [field]: 3 }).success).toBe(true);
    }
  });

  it("draw byte-identical markup with the totals absent or null", () => {
    for (const view of [cards.needsYouReal, cards.needsYouEmpty, cards.needsYouLong, cards.needsYouOversized]) {
      const nulls = { ...view, question_total: null, merge_total: null, merge_reviewed: null, working_total: null };
      expect(renderToStaticMarkup(createElement(NeedsYouWidget, nulls))).toBe(renderToStaticMarkup(createElement(NeedsYouWidget, view)));
    }
  });
});
