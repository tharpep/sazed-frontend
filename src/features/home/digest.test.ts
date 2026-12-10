import { describe, expect, it } from "vitest";

import type { Digest, DigestLine, DigestOutcome } from "@/api/record";
import {
  askedWord,
  briefLine,
  briefTitle,
  briefTone,
  canMarkFine,
  groupLines,
  isRunLine,
  lineDescription,
  lineTitle,
  lineTone,
  unreviewedLines,
  withFine,
  withoutFine,
} from "./digest";

function line(over: Partial<DigestLine> = {}): DigestLine {
  return {
    id: "record:1",
    kind: "did",
    at: "2026-12-10T14:00:00Z",
    who: "Notes filer",
    tool: "vault_file_note",
    effect: null,
    target: null,
    outcome: "done",
    detail: null,
    verdict: null,
    ...over,
  };
}

const did = (id: string, at: string, over: Partial<DigestLine> = {}) => line({ id, at, kind: "did", outcome: "done", ...over });
const asked = (id: string, at: string, over: Partial<DigestLine> = {}) =>
  line({ id, at, kind: "asked", outcome: "approved", who: "Weekly map check", tool: "restart_container", ...over });
const failed = (id: string, at: string, over: Partial<DigestLine> = {}) =>
  line({ id, at, kind: "failed", outcome: "failed", tool: "create_task", ...over });
const failedRun = (id: string, over: Partial<DigestLine> = {}) =>
  line({
    id: `run:${id}`,
    kind: "failed",
    outcome: "error",
    who: "Morning brief",
    tool: null,
    detail: "RuntimeError: gateway returned 502: Bad Gateway",
    ...over,
  });

const ids = (lines: DigestLine[]) => lines.map((l) => l.id);

function digestOf(lines: DigestLine[]): Digest {
  return {
    timezone: "America/New_York",
    start: "2026-12-09T05:00:00Z",
    end: "2026-12-11T05:00:00Z",
    lines,
    unreviewed: unreviewedLines(lines).length,
    omitted: 0,
  };
}

describe("groupLines", () => {
  it("groups lines failed, asked and did, newest first in each", () => {
    const lines = [
      did("d-old", "2026-12-10T08:00:00Z"),
      failed("f-old", "2026-12-10T07:00:00Z"),
      asked("a-new", "2026-12-10T12:00:00Z"),
      did("d-new", "2026-12-10T13:00:00Z"),
      failed("f-new", "2026-12-10T11:00:00Z"),
      asked("a-old", "2026-12-09T20:00:00Z"),
    ];
    const groups = groupLines(lines);
    expect(ids(groups.failed)).toEqual(["f-new", "f-old"]);
    expect(ids(groups.asked)).toEqual(["a-new", "a-old"]);
    expect(ids(groups.did)).toEqual(["d-new", "d-old"]);
    expect(Object.keys(groups)).toEqual(["failed", "asked", "did"]);
  });

  it("leaves the input order alone", () => {
    const lines = [did("a", "2026-12-10T08:00:00Z"), did("b", "2026-12-10T09:00:00Z")];
    groupLines(lines);
    expect(ids(lines)).toEqual(["a", "b"]);
  });

  it("returns empty groups for no lines", () => {
    expect(groupLines([])).toEqual({ failed: [], asked: [], did: [] });
  });
});

describe("isRunLine", () => {
  it("is true for a run id and false for a record id", () => {
    expect(isRunLine({ id: "run:6f1c" })).toBe(true);
    expect(isRunLine({ id: "record:812" })).toBe(false);
  });
});

describe("lineTitle", () => {
  it("titles a line by its effect with the first letter capitalised", () => {
    expect(lineTitle(did("record:1", "2026-12-10T14:00:00Z", { effect: "filed note Thor Pro/2026-12-10 grocery list.md" }))).toBe(
      "Filed note Thor Pro/2026-12-10 grocery list.md"
    );
  });

  it("titles a line with no effect by its tool", () => {
    expect(lineTitle(did("record:1", "2026-12-10T14:00:00Z", { tool: "create_task" }))).toBe("Ran create_task");
    expect(lineTitle(failed("record:2", "2026-12-10T14:00:00Z", { tool: "create_task" }))).toBe("create_task failed");
    expect(lineTitle(failed("record:3", "2026-12-10T14:00:00Z", { tool: "send_to_device", outcome: "refused" }))).toBe(
      "send_to_device was refused"
    );
    expect(lineTitle(failed("record:4", "2026-12-10T14:00:00Z", { tool: "send_to_device", outcome: "interrupted" }))).toBe(
      "send_to_device was interrupted"
    );
    expect(lineTitle(asked("record:5", "2026-12-10T14:00:00Z", { tool: "restart_container" }))).toBe("Asked to run restart_container");
  });

  it("names a line with neither effect nor tool", () => {
    expect(lineTitle(did("record:1", "2026-12-10T14:00:00Z", { tool: null }))).toBe("Ran unknown tool");
  });

  it("titles a failed run by its automation, and a missed run as missed", () => {
    expect(lineTitle(failedRun("r1"))).toBe("Morning brief failed");
    expect(lineTitle(failedRun("r2", { outcome: "missed", detail: null }))).toBe("Morning brief missed its run");
  });

  it("titles a run by its automation even when it carries an effect", () => {
    expect(lineTitle(failedRun("r3", { effect: "ran the brief" }))).toBe("Morning brief failed");
  });
});

describe("askedWord", () => {
  it.each<[DigestOutcome, string]>([
    ["approved", "you approved, it ran"],
    ["approved_failed", "you approved, it failed"],
    ["denied", "you denied it"],
    ["expired", "expired unanswered"],
    ["waiting", "waiting for you above"],
  ])("words an asked outcome of %s as %s", (outcome, words) => {
    expect(askedWord(outcome)).toBe(words);
  });
});

describe("lineDescription", () => {
  it("names who did a line", () => {
    expect(lineDescription(did("record:1", "2026-12-10T14:00:00Z"))).toBe("Notes filer");
  });

  it("names who asked and how it was answered", () => {
    expect(lineDescription(asked("record:2", "2026-12-10T14:00:00Z"))).toBe("Weekly map check · you approved, it ran");
    expect(lineDescription(asked("record:3", "2026-12-10T14:00:00Z", { outcome: "denied" }))).toBe("Weekly map check · you denied it");
  });

  it("adds a failed line's detail to who ran it", () => {
    expect(lineDescription(failed("record:4", "2026-12-10T14:00:00Z", { who: "Think mode", detail: "HTTP 404" }))).toBe("Think mode · HTTP 404");
    expect(lineDescription(failed("record:5", "2026-12-10T14:00:00Z", { who: "Think mode", detail: null }))).toBe("Think mode");
  });

  it("gives a failed run its error, or says none was recorded", () => {
    expect(lineDescription(failedRun("r1"))).toBe("RuntimeError: gateway returned 502: Bad Gateway");
    expect(lineDescription(failedRun("r2", { detail: null }))).toBe("No error was recorded.");
  });
});

describe("lineTone", () => {
  it("is err for a failed line, warn for a waiting ask and neutral otherwise", () => {
    expect(lineTone(failed("record:1", "2026-12-10T14:00:00Z"))).toBe("err");
    expect(lineTone(asked("record:2", "2026-12-10T14:00:00Z", { outcome: "waiting" }))).toBe("warn");
    expect(lineTone(asked("record:3", "2026-12-10T14:00:00Z"))).toBe("neutral");
    expect(lineTone(did("record:4", "2026-12-10T14:00:00Z"))).toBe("neutral");
  });
});

describe("canMarkFine", () => {
  it("offers Fine only on an unverdicted line that is not a waiting ask", () => {
    expect(canMarkFine({ verdict: null, outcome: "done" })).toBe(true);
    expect(canMarkFine({ verdict: null, outcome: "approved" })).toBe(true);
    expect(canMarkFine({ verdict: null, outcome: "error" })).toBe(true);
    expect(canMarkFine({ verdict: "fine", outcome: "done" })).toBe(false);
    expect(canMarkFine({ verdict: null, outcome: "waiting" })).toBe(false);
    expect(canMarkFine({ verdict: "fine", outcome: "waiting" })).toBe(false);
  });
});

describe("unreviewedLines", () => {
  it("drops lines with a verdict and asks still waiting", () => {
    const lines = [
      did("keep", "2026-12-10T08:00:00Z"),
      did("seen", "2026-12-10T09:00:00Z", { verdict: "fine" }),
      asked("waits", "2026-12-10T10:00:00Z", { outcome: "waiting" }),
    ];
    expect(ids(unreviewedLines(lines))).toEqual(["keep"]);
  });
});

describe("briefTitle", () => {
  const dids = (n: number) => Array.from({ length: n }, (_, i) => did(`d${i}`, "2026-12-10T08:00:00Z"));

  it("counts the unreviewed lines per kind and drops zeros", () => {
    expect(briefTitle([...dids(6), failed("f", "2026-12-10T09:00:00Z")])).toBe("6 done on its own · 1 failed");
    expect(briefTitle([...dids(6), asked("a", "2026-12-10T09:00:00Z"), failed("f", "2026-12-10T09:00:00Z")])).toBe(
      "6 done on its own · 1 asked · 1 failed"
    );
    expect(briefTitle([asked("a", "2026-12-10T09:00:00Z")])).toBe("1 asked");
  });

  it("leaves out lines already marked fine and asks still waiting", () => {
    const lines = [
      ...dids(2),
      did("seen", "2026-12-10T09:00:00Z", { verdict: "fine" }),
      asked("waits", "2026-12-10T09:00:00Z", { outcome: "waiting" }),
    ];
    expect(briefTitle(lines)).toBe("2 done on its own");
  });

  it("is empty when nothing is unreviewed", () => {
    expect(briefTitle([])).toBe("");
  });
});

describe("briefLine", () => {
  it("shows the newest unreviewed failed line first, then asked, then did", () => {
    const f = failed("f", "2026-12-10T09:00:00Z");
    const a = asked("a", "2026-12-10T10:00:00Z");
    const d = did("d", "2026-12-10T11:00:00Z");
    expect(briefLine([d, a, f])?.id).toBe("f");
    expect(briefLine([d, a])?.id).toBe("a");
    expect(briefLine([d])?.id).toBe("d");
    expect(briefLine([])).toBeNull();
  });

  it("skips a failed line already marked fine", () => {
    const seen = failed("f", "2026-12-10T09:00:00Z", { verdict: "fine" });
    expect(briefLine([seen, did("d", "2026-12-10T11:00:00Z")])?.id).toBe("d");
  });
});

describe("briefTone", () => {
  it("is err while a failed line is unreviewed, else ok", () => {
    expect(briefTone([did("d", "2026-12-10T08:00:00Z"), failed("f", "2026-12-10T09:00:00Z")])).toBe("err");
    expect(briefTone([did("d", "2026-12-10T08:00:00Z"), failed("f", "2026-12-10T09:00:00Z", { verdict: "fine" })])).toBe("ok");
    expect(briefTone([did("d", "2026-12-10T08:00:00Z")])).toBe("ok");
    expect(briefTone([])).toBe("ok");
  });
});

describe("withFine", () => {
  const lines = [did("a", "2026-12-10T08:00:00Z"), did("b", "2026-12-10T09:00:00Z"), did("c", "2026-12-10T10:00:00Z")];

  it("marks a line fine in place without moving it, and lowers unreviewed", () => {
    const next = withFine(digestOf(lines), "b");
    expect(ids(next.lines)).toEqual(["a", "b", "c"]);
    expect(next.lines.map((l) => l.verdict)).toEqual([null, "fine", null]);
    expect(next.unreviewed).toBe(2);
  });

  it("does not change the digest it was given", () => {
    const before = digestOf(lines);
    withFine(before, "a");
    expect(before.lines[0].verdict).toBeNull();
    expect(before.unreviewed).toBe(3);
  });

  it("returns the digest unchanged for an unknown id, a marked line or a waiting ask", () => {
    const waiting = asked("w", "2026-12-10T11:00:00Z", { outcome: "waiting" });
    const marked = did("m", "2026-12-10T12:00:00Z", { verdict: "fine" });
    const digest = digestOf([...lines, waiting, marked]);
    expect(withFine(digest, "nope")).toBe(digest);
    expect(withFine(digest, "m")).toBe(digest);
    expect(withFine(digest, "w")).toBe(digest);
  });

  it("never lowers unreviewed below zero", () => {
    expect(withFine({ ...digestOf(lines), unreviewed: 0 }, "a").unreviewed).toBe(0);
  });
});

describe("withoutFine", () => {
  it("puts a marked line back in place and raises unreviewed", () => {
    const lines = [did("a", "2026-12-10T08:00:00Z"), did("b", "2026-12-10T09:00:00Z")];
    const marked = withFine(digestOf(lines), "a");
    const reverted = withoutFine(marked, "a");
    expect(reverted).toEqual(digestOf(lines));
  });

  it("returns the digest unchanged for a line with no verdict", () => {
    const digest = digestOf([did("a", "2026-12-10T08:00:00Z")]);
    expect(withoutFine(digest, "a")).toBe(digest);
  });
});
