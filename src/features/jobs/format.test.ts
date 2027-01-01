import { describe, expect, it } from "vitest";

import { rawJson, wentWrong } from "./format";

describe("rawJson", () => {
  it.each([
    ['{"found":2,"names":["a","b"]}', { found: 2, names: ["a", "b"] }],
    ['  [1, 2]\n', [1, 2]],
    ['```json\n{"ok":true}\n```', { ok: true }],
    ['```\n{"ok":true}\n```', { ok: true }],
  ])("takes %j for JSON and nothing else, and sets it out", (result, value) => {
    expect(rawJson(result)).toBe(JSON.stringify(value, null, 2));
  });

  it.each([
    "Found two things.",
    '{"ok":true}\n\nAnd a sentence after it.',
    'Here it is:\n```json\n{"ok":true}\n```',
    '```json\n{"ok":true}\n```\n\n**Pull request (opened):** https://example.com/pull/4',
    "[the guide](https://example.com) covers it",
    "{not json}",
    "42",
    "",
  ])("leaves %j as prose", (result) => {
    expect(rawJson(result)).toBeNull();
  });
});

describe("wentWrong", () => {
  const job = (error: string | null, over: Partial<Parameters<typeof wentWrong>[0]> = {}) => wentWrong({ status: "failed", result: null, error, ...over });

  it("says a job that ran out of steps used them all, and whether it got to an answer", () => {
    expect(job("stopped at the 30-tool-call cap").said).toBe("It used all 30 of its steps before it wrote an answer.");
    expect(job("stopped at the 30-tool-call cap", { result: "Half of it." }).said).toBe("It used all 30 of its steps.");
  });

  it("says the other stops in plain words", () => {
    expect(job("hit the job timeout")).toEqual({ said: "It ran out of time." });
    expect(job("worker stopped reporting")).toEqual({ said: "The worker stopped reporting." });
  });

  it("still says something when no reason came", () => {
    expect(job(null)).toEqual({ said: "It stopped without saying why." });
    expect(job("  ")).toEqual({ said: "It stopped without saying why." });
    expect(job(null, { status: "timed_out" })).toEqual({ said: "It ran out of time." });
  });

  it("says a short reason as it came", () => {
    expect(job("repo example/recipes not found")).toEqual({ said: "repo example/recipes not found" });
  });

  it("leads with the first line of a long reason and keeps the whole of it", () => {
    const error = "git clone failed\nfatal: could not read from remote";
    expect(job(error)).toEqual({ said: "git clone failed", whole: error });
  });

  it("cuts one very long line short and keeps the whole of it", () => {
    const error = "x".repeat(500);
    const { said, whole } = job(error);
    expect(said.length).toBeLessThanOrEqual(201);
    expect(said.endsWith("…")).toBe(true);
    expect(whole).toBe(error);
  });
});
