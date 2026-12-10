import { describe, expect, it } from "vitest";

import type { Approval } from "@/api/approvals";
import { ApiError } from "@/api/client";
import {
  actorLabel,
  addNotice,
  argsView,
  canApprove,
  conflictKind,
  expiresIn,
  failureChangedId,
  heldRows,
  movedIds,
  releaseOutcome,
  removeNotice,
  shiftedByFailure,
  toolName,
  whoWhen,
  type HeldApproval,
} from "./held";

function row(id: string, created_at: string, over: Partial<Approval> = {}): HeldApproval {
  return {
    id,
    kind: "held_action",
    title: `Send ${id}`,
    created_at,
    expires_at: null,
    tool: "send_email",
    actor: "chat",
    reason: "It can't be undone.",
    args: {},
    ...over,
  } as HeldApproval;
}

describe("heldRows", () => {
  it("keeps only held_action rows", () => {
    const rows = [row("a", "2026-12-09T08:00:00Z"), row("b", "2026-12-09T08:01:00Z", { kind: "plan" })];
    expect(heldRows(rows).map((r) => r.id)).toEqual(["a"]);
  });

  it("keeps a held_action row whose tool is null", () => {
    expect(heldRows([row("a", "2026-12-09T08:00:00Z", { tool: null })]).map((r) => r.id)).toEqual(["a"]);
  });

  it("puts the oldest first", () => {
    const rows = [row("new", "2026-12-09T09:00:00Z"), row("old", "2026-12-09T07:00:00Z"), row("mid", "2026-12-09T08:00:00Z")];
    expect(heldRows(rows).map((r) => r.id)).toEqual(["old", "mid", "new"]);
  });

  it("does not reorder the list it was given", () => {
    const rows = [row("new", "2026-12-09T09:00:00Z"), row("old", "2026-12-09T07:00:00Z")];
    heldRows(rows);
    expect(rows.map((r) => r.id)).toEqual(["new", "old"]);
  });
});

describe("canApprove and toolName", () => {
  it("allows a row that names its tool", () => {
    expect(canApprove(row("a", "2026-12-09T08:00:00Z"))).toBe(true);
    expect(toolName(row("a", "2026-12-09T08:00:00Z"))).toBe("send_email");
  });

  it("blocks a row whose tool is null or absent and calls it unknown", () => {
    const nulled = row("a", "2026-12-09T08:00:00Z", { tool: null });
    const absent = row("b", "2026-12-09T08:00:00Z", { tool: undefined });
    expect([canApprove(nulled), canApprove(absent)]).toEqual([false, false]);
    expect([toolName(nulled), toolName(absent)]).toEqual(["unknown tool", "unknown tool"]);
  });
});

describe("argsView", () => {
  it("shows a string as it is, so a body keeps its line breaks", () => {
    expect(argsView({ body: "Hi Dana,\n\nSee you Friday." })).toEqual({
      kind: "entries",
      entries: [["body", "Hi Dana,\n\nSee you Friday."]],
    });
  });

  it("pretty-prints numbers, null and nested values", () => {
    expect(argsView({ vmid: 105, to: ["a@x.com"], cc: null, opts: { dry: false } })).toEqual({
      kind: "entries",
      entries: [
        ["vmid", "105"],
        ["to", '[\n  "a@x.com"\n]'],
        ["cc", "null"],
        ["opts", '{\n  "dry": false\n}'],
      ],
    });
  });

  it("says arguments were not recorded for null or absent args", () => {
    expect(argsView(null)).toEqual({ kind: "note", text: "Arguments not recorded" });
    expect(argsView(undefined)).toEqual({ kind: "note", text: "Arguments not recorded" });
  });

  it("says there are no arguments for an empty object", () => {
    expect(argsView({})).toEqual({ kind: "note", text: "No arguments" });
  });

  it("falls back to JSON for an array or a scalar", () => {
    expect(argsView([1, 2])).toEqual({ kind: "raw", text: "[\n  1,\n  2\n]" });
    expect(argsView(5)).toEqual({ kind: "raw", text: "5" });
    expect(argsView("x")).toEqual({ kind: "raw", text: '"x"' });
  });
});

describe("actorLabel", () => {
  it("names the known actors and passes an unknown one through", () => {
    expect(actorLabel("chat")).toBe("Chat");
    expect(actorLabel("think")).toBe("Think mode");
    expect(actorLabel("automation")).toBe("An automation");
    expect(actorLabel("nightly-check")).toBe("nightly-check");
  });

  it("falls back when there is no actor", () => {
    expect(actorLabel(undefined)).toBe("Sazed");
    expect(actorLabel(null)).toBe("Sazed");
  });
});

describe("whoWhen", () => {
  const now = new Date("2026-12-09T08:00:00Z");

  it("names the actor and the age", () => {
    expect(whoWhen(row("a", "2026-12-09T07:00:00Z", { actor: "think" }), now)).toBe("Think mode · 1h ago");
  });

  it("adds unknown tool when the row has none", () => {
    expect(whoWhen(row("a", "2026-12-09T07:00:00Z", { tool: null }), now)).toBe("Chat · 1h ago · unknown tool");
  });
});

describe("releaseOutcome", () => {
  it("says approved when the server sent no release", () => {
    expect(releaseOutcome(undefined)).toEqual({ text: "Approved.", problem: false });
    expect(releaseOutcome(null)).toEqual({ text: "Approved.", problem: false });
  });

  it("adds the first line of what came back on success", () => {
    expect(releaseOutcome({ status: "success", content: "Message queued\nid 42" })).toEqual({
      text: "Approved. Message queued",
      problem: false,
    });
  });

  it("leaves out empty or null content", () => {
    expect(releaseOutcome({ status: "success", content: "  " })).toEqual({ text: "Approved.", problem: false });
    expect(releaseOutcome({ status: "success", content: null })).toEqual({ text: "Approved.", problem: false });
  });

  it("calls any status but success a problem and keeps the status", () => {
    expect(releaseOutcome({ status: "error", content: "SMTP refused" })).toEqual({
      text: "Approved, but it ran with a problem (error). SMTP refused",
      problem: true,
    });
    expect(releaseOutcome({ status: "error", content: null })).toEqual({
      text: "Approved, but it ran with a problem (error).",
      problem: true,
    });
  });

  it("cuts a long first line", () => {
    const { text } = releaseOutcome({ status: "success", content: "x".repeat(300) });
    expect(text.length).toBeLessThan(140);
    expect(text.endsWith("…")).toBe(true);
  });
});

describe("conflictKind", () => {
  it("is handled for a plain 409", () => {
    const detail = "not waiting for an answer (already decided, expired or unknown)";
    expect(conflictKind(new ApiError(JSON.stringify({ detail }), 409))).toBe("handled");
  });

  it("is reopened for the exact detail Sazed sends when a release did not run", () => {
    const detail = "Tool unavailable. It is waiting for an answer again.";
    expect(conflictKind(new ApiError(JSON.stringify({ detail }), 409))).toBe("reopened");
  });

  it("is reopened when the body is plain text ending the same way", () => {
    expect(conflictKind(new ApiError("Nope. It is waiting for an answer again.", 409))).toBe("reopened");
  });

  it("is handled when the phrase is not the end of the detail", () => {
    const detail = "It is waiting for an answer again. Not really.";
    expect(conflictKind(new ApiError(JSON.stringify({ detail }), 409))).toBe("handled");
  });

  it("is null for other statuses and other errors", () => {
    expect(conflictKind(new ApiError("down", 500))).toBeNull();
    expect(conflictKind(new TypeError("Failed to fetch"))).toBeNull();
  });
});

describe("movedIds", () => {
  it("is every id on the first load", () => {
    expect(movedIds([], ["a", "b"])).toEqual(["a", "b"]);
  });

  it("is empty when nothing changed", () => {
    expect(movedIds(["a", "b"], ["a", "b"])).toEqual([]);
  });

  it("names the rows that slid up after a drop", () => {
    expect(movedIds(["a", "b", "c"], ["b", "c"])).toEqual(["b", "c"]);
    expect(movedIds(["a", "b", "c"], ["a", "c"])).toEqual(["c"]);
  });

  it("leaves rows above a new arrival alone", () => {
    expect(movedIds(["a"], ["a", "b"])).toEqual(["b"]);
  });
});

describe("expiresIn", () => {
  const now = new Date("2026-12-09T08:00:00Z");

  it("counts minutes, hours and days ahead", () => {
    expect(expiresIn("2026-12-09T08:30:00Z", now)).toBe("in 30m");
    expect(expiresIn("2026-12-09T13:00:00Z", now)).toBe("in 5h");
    expect(expiresIn("2026-12-12T08:00:00Z", now)).toBe("in 3d");
  });

  it("says expired for a time that has passed", () => {
    expect(expiresIn("2026-12-09T07:00:00Z", now)).toBe("expired");
  });

  it("is empty when there is no expiry", () => {
    expect(expiresIn(null, now)).toBe("");
  });
});

describe("addNotice and removeNotice", () => {
  const warn = (id: number) => ({ id, text: `warn ${id}`, warn: true });
  const calm = (id: number) => ({ id, text: `calm ${id}`, warn: false });

  it("replaces an earlier neutral note with a newer one", () => {
    expect(addNotice([calm(1)], calm(2))).toEqual([calm(2)]);
  });

  it("never lets a neutral note replace a warning", () => {
    expect(addNotice([warn(1)], calm(2))).toEqual([warn(1), calm(2)]);
    expect(addNotice([warn(1), calm(2)], calm(3))).toEqual([warn(1), calm(3)]);
  });

  it("stacks warnings", () => {
    expect(addNotice([warn(1), calm(2)], warn(3))).toEqual([warn(1), calm(2), warn(3)]);
  });

  it("removes one note by id", () => {
    expect(removeNotice([warn(1), calm(2)], 1)).toEqual([calm(2)]);
    expect(removeNotice([warn(1)], 9)).toEqual([warn(1)]);
  });
});

describe("failureChangedId", () => {
  const ids = ["a", "b", "c"];

  it("returns the row whose failure line appeared", () => {
    expect(failureChangedId(ids, {}, { b: "Couldn't approve that." })).toBe("b");
  });

  it("returns the row whose failure line went away", () => {
    expect(failureChangedId(ids, { b: "Couldn't approve that." }, {})).toBe("b");
  });

  it("returns the row whose failure line changed text", () => {
    expect(failureChangedId(ids, { c: "x" }, { c: "y" })).toBe("c");
  });

  it("returns the topmost row when several changed", () => {
    expect(failureChangedId(ids, {}, { c: "y", b: "x" })).toBe("b");
    expect(failureChangedId(ids, { a: "x" }, { a: "y", c: "z" })).toBe("a");
  });

  it("returns null when no line changed", () => {
    expect(failureChangedId(ids, {}, {})).toBeNull();
    expect(failureChangedId(ids, { b: "x" }, { b: "x" })).toBeNull();
  });

  it("counts a missing entry and an empty string as equal", () => {
    expect(failureChangedId(ids, {}, { b: "" })).toBeNull();
    expect(failureChangedId(ids, { b: "" }, {})).toBeNull();
  });

  it("ignores failures for rows that are not listed", () => {
    expect(failureChangedId(ids, {}, { gone: "x" })).toBeNull();
  });
});

describe("shiftedByFailure", () => {
  const ids = ["a", "b", "c"];

  it("is empty when no failure line changed", () => {
    expect(shiftedByFailure(ids, { b: "x" }, { b: "x" })).toEqual([]);
  });

  it("names the rows below one whose failure line appeared", () => {
    expect(shiftedByFailure(ids, {}, { a: "Couldn't approve that." })).toEqual(["b", "c"]);
    expect(shiftedByFailure(ids, {}, { b: "Couldn't deny that." })).toEqual(["c"]);
  });

  it("names the rows below one whose failure line went away or changed", () => {
    expect(shiftedByFailure(ids, { a: "x" }, {})).toEqual(["b", "c"]);
    expect(shiftedByFailure(ids, { b: "x" }, { b: "y" })).toEqual(["c"]);
  });

  it("starts below the topmost change when several changed", () => {
    expect(shiftedByFailure(ids, {}, { a: "x", c: "y" })).toEqual(["b", "c"]);
  });

  it("ignores failures for rows that are no longer listed", () => {
    expect(shiftedByFailure(ids, {}, { gone: "x" })).toEqual([]);
  });

  it("is empty when the changed row is the last", () => {
    expect(shiftedByFailure(ids, {}, { c: "x" })).toEqual([]);
  });

  it("is empty when an empty string replaces a missing entry", () => {
    expect(shiftedByFailure(ids, {}, { a: "" })).toEqual([]);
  });

  it("returns only the rows below the changed one, never the changed row itself", () => {
    const changed = failureChangedId(ids, {}, { b: "x" });
    expect(shiftedByFailure(ids, {}, { b: "x" })).toEqual(ids.slice(ids.indexOf(changed!) + 1));
    expect(shiftedByFailure(ids, {}, { b: "x" })).not.toContain("b");
  });
});
