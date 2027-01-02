import { describe, expect, it } from "vitest";

import { missesMiddle, stepsOfJob } from "./jobEvents";

const at = (s: number) => `2030-06-01T00:00:${String(s).padStart(2, "0")}+00:00`;

const use = (s: number, id: string, name: string, input: object) => ({
  at: at(s),
  event: { type: "assistant", message: { content: [{ type: "text", text: "Next." }, { type: "tool_use", id, name, input }] } },
});

const answer = (s: number, id: string, content: unknown, isError = false) => ({
  at: at(s),
  event: { type: "user", message: { content: [{ type: "tool_result", tool_use_id: id, content, is_error: isError }] } },
});

const update = (s: number, index: number, state: string, info: Record<string, unknown>) => ({
  at: at(s),
  event: {
    event: "step_update",
    step_update: { step_index: index, step_type: "tool", state, tool_name: info.name, tool_info: info },
  },
});

describe("stepsOfJob", () => {
  it("reads one step from each tool call, with what it acted on", () => {
    const events = [use(1, "a", "Read", { file_path: "/repo/app/list.py" }), answer(2, "a", "contents"), use(3, "b", "Bash", { command: "pytest  -q\n" })];
    expect(stepsOfJob({ events })).toEqual([
      { at: at(1), text: "Read: /repo/app/list.py" },
      { at: at(3), text: "Bash: pytest -q" },
    ]);
  });

  it.each([
    ["plain text", "Exit code 1\nassert 2 == 3"],
    ["text blocks", [{ type: "text", text: "Exit code 1\nassert 2 == 3" }]],
  ])("marks the call whose result failed, with what went wrong, sent as %s", (_name, content) => {
    const events = [use(1, "a", "Bash", { command: "pytest" }), use(2, "b", "Bash", { command: "ruff" }), answer(3, "a", content, true)];
    expect(stepsOfJob({ events })).toEqual([
      { at: at(1), text: "Bash: pytest", failed: true, note: "Exit code 1: assert 2 == 3" },
      { at: at(2), text: "Bash: ruff" },
    ]);
  });

  it("leaves the tool's own tags out of the reason", () => {
    const events = [use(1, "a", "Edit", { file: "a.ts" }), answer(2, "a", "<tool_use_error>File has changed</tool_use_error>", true)];
    expect(stepsOfJob({ events })[0].note).toBe("File has changed");
  });

  it("counts the repeated updates of one step once, at the time it started", () => {
    const info = { name: "read_file", parameters: { Path: "/srv/notes.md" } };
    const events = [update(1, 2, "ACTIVE", info), update(4, 2, "DONE", { ...info, output: "..." }), update(5, 3, "ACTIVE", info)];
    expect(stepsOfJob({ events })).toEqual([
      { at: at(1), text: "read_file: /srv/notes.md" },
      { at: at(5), text: "read_file: /srv/notes.md" },
    ]);
  });

  it("marks a step whose last update is an error, with its message", () => {
    const info = { name: "search_web", parameters: { query: "seed catalogues" } };
    const events = [update(1, 5, "ACTIVE", info), update(2, 5, "ERROR", { ...info, error: { type: "TOOL_ERROR", message: "Could not reach it\nretry" } })];
    expect(stepsOfJob({ events })).toEqual([{ at: at(1), text: "search_web: seed catalogues", failed: true, note: "Could not reach it" }]);
  });

  it("names a connected tool called through the wrapper", () => {
    const events = [update(1, 2, "DONE", { name: "call_mcp_tool", parameters: { ToolName: "board_card", Arguments: {}, ServerName: "gateway" } })];
    expect(stepsOfJob({ events })[0].text).toBe("mcp__server__board_card");
  });

  it("adds only the timeline's steps that are newer than the last event", () => {
    const events = [use(1, "a", "Bash", { command: "pytest" }), answer(5, "a", "ok")];
    const timeline = [
      { at: at(1), text: "Bash: pytest" },
      { at: at(5), text: "Bash: pytest" },
      { at: at(9), text: "Bash: ruff" },
    ];
    expect(stepsOfJob({ events, timeline }).map((s) => s.text)).toEqual(["Bash: pytest", "Bash: ruff"]);
  });

  it.each([{}, { events: [] }])("takes the whole timeline when there are no events (%j)", (job) => {
    const timeline = [{ at: at(1), text: "Bash: pytest" }];
    expect(stepsOfJob({ ...job, timeline })).toEqual(timeline);
  });

  it("gives no steps for a job that used no tool", () => {
    expect(stepsOfJob({})).toEqual([]);
    expect(stepsOfJob({ events: [{ at: at(1), event: { event: "init" } }, { at: at(2), event: { type: "result" } }], timeline: [] })).toEqual([]);
  });
});

describe("missesMiddle", () => {
  const full = Array.from({ length: 500 }, () => use(1, "a", "Bash", { command: "pytest" }));

  it("says so only when the kept events are full and later steps come from the timeline", () => {
    const later = [{ at: at(9), text: "Bash: ruff" }];
    expect(missesMiddle({ events: full, timeline: later })).toBe(true);
    expect(missesMiddle({ events: full, timeline: [] })).toBe(false);
    expect(missesMiddle({ events: full, timeline: [{ at: at(1), text: "Bash: pytest" }, ...later] })).toBe(false);
    expect(missesMiddle({ events: full.slice(1), timeline: later })).toBe(false);
  });
});
