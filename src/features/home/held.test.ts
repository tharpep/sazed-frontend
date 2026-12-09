import { describe, expect, it } from "vitest";

import type { Approval } from "@/api/approvals";
import { ApiError } from "@/api/client";
import { actorLabel, argEntries, expiresIn, heldRows, isAlreadyHandled, releasedLine } from "./held";

function row(id: string, created_at: string, over: Partial<Approval> = {}): Approval {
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
  };
}

describe("heldRows", () => {
  it("keeps only held_action rows", () => {
    const rows = [row("a", "2026-12-09T08:00:00Z"), row("b", "2026-12-09T08:01:00Z", { kind: "plan" })];
    expect(heldRows(rows).map((r) => r.id)).toEqual(["a"]);
  });

  it("drops a held_action row that has no tool", () => {
    expect(heldRows([row("a", "2026-12-09T08:00:00Z", { tool: undefined })])).toEqual([]);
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

describe("argEntries", () => {
  it("shows a string as it is, so a body keeps its line breaks", () => {
    expect(argEntries({ body: "Hi Dana,\n\nSee you Friday." })).toEqual([["body", "Hi Dana,\n\nSee you Friday."]]);
  });

  it("pretty-prints numbers and nested values", () => {
    expect(argEntries({ vmid: 105, to: ["a@x.com"], opts: { dry: false } })).toEqual([
      ["vmid", "105"],
      ["to", '[\n  "a@x.com"\n]'],
      ["opts", '{\n  "dry": false\n}'],
    ]);
  });

  it("shows null as null", () => {
    expect(argEntries({ cc: null })).toEqual([["cc", "null"]]);
  });

  it("gives no entries when args is not an object", () => {
    expect(argEntries(undefined)).toEqual([]);
    expect(argEntries(null)).toEqual([]);
    expect(argEntries("x")).toEqual([]);
    expect(argEntries([1, 2])).toEqual([]);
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
  });
});

describe("releasedLine", () => {
  it("says approved when the server sent no release", () => {
    expect(releasedLine(undefined)).toBe("Approved.");
  });

  it("adds the release status and the first line of its content", () => {
    expect(releasedLine({ status: "sent", content: "Message queued\nid 42" })).toBe("Approved. sent: Message queued");
  });

  it("leaves out empty content", () => {
    expect(releasedLine({ status: "sent", content: "  " })).toBe("Approved. sent");
  });

  it("cuts a long first line", () => {
    const line = releasedLine({ status: "ok", content: "x".repeat(300) });
    expect(line.length).toBeLessThan(140);
    expect(line.endsWith("…")).toBe(true);
  });
});

describe("isAlreadyHandled", () => {
  it("is true for a 409", () => {
    expect(isAlreadyHandled(new ApiError("decided", 409))).toBe(true);
  });

  it("is false for other statuses and other errors", () => {
    expect(isAlreadyHandled(new ApiError("down", 500))).toBe(false);
    expect(isAlreadyHandled(new TypeError("Failed to fetch"))).toBe(false);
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
