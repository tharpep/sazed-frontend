import { describe, expect, it } from "vitest";

import { ApiError } from "@/api/client";
import { mergeError, undoError } from "./mergeErrors";

function api(status: number, detail: string) {
  return new ApiError(JSON.stringify({ detail }), status);
}

describe("mergeError", () => {
  it("reads a 409 or a vanished note as a change since the page loaded", () => {
    expect(mergeError(api(409, "inbox/a.md changed since it was opened"))).toMatch(/^A note changed/);
    expect(mergeError(api(403, "no note at inbox/a.md"))).toMatch(/^A note changed/);
  });

  it("passes any other refusal through", () => {
    expect(mergeError(api(403, "merge is allowed only under inbox/, notes//: claude/x.md"))).toMatch(/^merge is/);
  });
});

describe("undoError", () => {
  it("says the originals are in the archive when the merged note moved or changed", () => {
    expect(undoError(api(409, "notes/x/m.md changed since the merge"))).toMatch(/filed or edited since/);
    expect(undoError(api(403, "no note at inbox/m.md"))).toMatch(/filed or edited since/);
  });

  it("names an old path that holds a new note", () => {
    expect(undoError(api(409, "inbox/a.md is taken now"))).toBe(
      "Can't undo: inbox/a.md holds a new note now. The originals are kept in the archive."
    );
  });
});
