import { describe, expect, it } from "vitest";

import type { SessionStep } from "@/api/sessions";
import { toolCallPending, toolUseToToolCall } from "@/lib/toolMap";
import type { ToolBlock } from "@/mock/data";

import { PLACE_WORD, blocksOf, fromChat, fromJob, fromSession, linesOf, type Mark, type Place, type Step } from "./model";

const AT = "2030-06-01T00:00:00Z";

const steps = (...of: (Place | [Place, Mark])[]): Step[] =>
  of.map((entry, i) => {
    const [place, mark] = typeof entry === "string" ? [entry, "done" as const] : entry;
    return { id: `s${i}`, place, words: `${place} ${i}`, at: AT, mark };
  });

const times = (n: number, place: Place): Place[] => Array.from({ length: n }, () => place);

const blocks = (of: Step[]) => blocksOf({ steps: of, state: "done" });

describe("grouping steps into blocks", () => {
  it("puts each stretch of one kind of work in its own block, in order", () => {
    const found = blocks(steps("look", "look", "change", "change", "change", "run", "look"));
    expect(found.map((b) => [b.title, b.steps.length])).toEqual([
      ["Read files", 2],
      ["Changed files", 3],
      ["Ran commands", 1],
      ["Read files", 1],
    ]);
  });

  it("keeps eight stretches apart and merges once there are more", () => {
    const places: Place[] = ["look", "change", "run", "web", "helper", "board", "email", "notes", "money"];
    expect(blocks(steps(...places.slice(0, 8)))).toHaveLength(8);
    const found = blocks(steps(...places));
    expect(found.length).toBeLessThanOrEqual(8);
    expect(found.flatMap((b) => b.steps.map((s) => s.id))).toEqual(places.map((_, i) => `s${i}`));
  });

  it("never draws more than eight blocks, the same kind next to itself, or drops a step, whatever the run", () => {
    const kinds: Place[] = ["look", "change", "run", "web", "helper"];
    let seed = 7;
    const next = (below: number) => (seed = (seed * 48271) % 2147483647) % below;
    for (let trial = 0; trial < 300; trial++) {
      const run = steps(...Array.from({ length: 1 + next(40) }, () => times(1 + next(3), kinds[next(2 + (trial % 4))])).flat());
      const found = blocks(run);
      expect(found.length).toBeLessThanOrEqual(8);
      expect(found.flatMap((b) => b.steps)).toEqual(run);
      found.slice(1).forEach((b, i) => expect(b.place).not.toBe(found[i].place));
    }
  });

  it("names a merged block after the work most of it was", () => {
    const run = steps(...times(5, "change"), "run", ...times(5, "look"), "web", "helper", "board", "email", "notes", "money", "memory");
    for (const block of blocks(run)) {
      const count = (place: Place) => block.steps.filter((s) => s.place === place).length;
      expect(count(block.place!)).toBe(Math.max(...block.steps.map((s) => count(s.place))));
      expect(block.title).toBe(PLACE_WORD[block.place!]);
    }
  });

  it("draws nothing for no steps", () => {
    expect(blocks([])).toEqual([]);
    expect(linesOf([])).toEqual([]);
  });

  it("draws one block for one step", () => {
    const found = blocks(steps("run"));
    expect(found).toHaveLength(1);
    expect(found[0]).toMatchObject({ title: "Ran commands", mark: "done" });
    expect(found[0].steps).toHaveLength(1);
  });

  it("does not mark a block failed for a failure the run went past, and keeps the failed step", () => {
    const found = blocks(steps("look", ["run", "failed"], "run", "change", "change"));
    expect(found.map((b) => b.mark)).toEqual(["done", "done", "done"]);
    expect(found[1].steps.map((s) => s.mark)).toEqual(["failed", "done"]);
  });

  it("does not mark an earlier block failed when that block ends on a failure the run went past", () => {
    const found = blocks(steps("look", ["run", "failed"], "change"));
    expect(found.map((b) => b.mark)).toEqual(["done", "done", "done"]);
  });

  it("marks the last block failed when the run ends on a failure", () => {
    const found = blocks(steps("look", "change", "run", ["run", "failed"]));
    expect(found.map((b) => b.mark)).toEqual(["done", "done", "failed"]);
  });

  it("marks only the last block as the one going on now", () => {
    const found = blocks(steps("look", "change", ["run", "now"]));
    expect(found.map((b) => b.mark)).toEqual(["done", "done", "now"]);
  });
});

describe("counting repeats", () => {
  const same = (words: string, mark: Mark = "done", note?: string): Step => ({ id: `${words}${mark}${note}`, place: "run", words, at: AT, mark, note });

  it("counts the same step in a row once, and starts again after another step", () => {
    const lines = linesOf([same("Ran pytest"), same("Ran pytest"), same("Ran pytest"), same("Ran ruff"), same("Ran pytest")]);
    expect(lines.map((l) => [l.words, l.times])).toEqual([
      ["Ran pytest", 3],
      ["Ran ruff", 1],
      ["Ran pytest", 1],
    ]);
  });

  it("shows a repeat that is going on now as now, with its latest time", () => {
    const lines = linesOf([same("Ran pytest"), { ...same("Ran pytest", "now"), at: "2030-06-01T00:05:00Z" }]);
    expect(lines).toHaveLength(1);
    expect(lines[0]).toMatchObject({ times: 2, mark: "now", at: "2030-06-01T00:05:00Z" });
  });

  it("does not fold a failed try into the tries that worked, or two different reasons into one", () => {
    const lines = linesOf([same("Ran pytest"), same("Ran pytest", "failed", "exit 1"), same("Ran pytest", "failed", "exit 2"), same("Ran pytest")]);
    expect(lines.map((l) => [l.mark, l.times, l.note])).toEqual([
      ["done", 1, undefined],
      ["failed", 1, "exit 1"],
      ["failed", 1, "exit 2"],
      ["done", 1, undefined],
    ]);
  });
});

const row = (n: number, tool: string | null, target: string | null, over: Partial<SessionStep> = {}): SessionStep => ({
  ts: 1906502400 + n * 4.5,
  at: `2030-06-01T00:00:${String(n).padStart(2, "0")}.684058+00:00`,
  seq: 0,
  kind: "tool",
  tool,
  target,
  text: "ok",
  error: false,
  ...over,
});

const marker = (n: number, kind: string) => row(n, null, null, { kind, text: "" });

describe("fromSession", () => {
  const rows = [
    marker(0, "agent_start"),
    marker(1, "prompt"),
    row(2, "Read", "C:\\work\\recipes\\src\\list.ts"),
    row(3, "Grep", "servings"),
    row(4, "Edit", "/work/recipes/src/list.ts"),
    row(5, "Bash", "pytest", { text: "failed, exit 1", error: true }),
    row(6, "WebSearch", null),
    row(7, "WebFetch", "https://www.example.com/docs/"),
    row(8, "Agent", "a reviewer to check it"),
    row(9, "mcp__sazed__board_card", "item"),
    marker(10, "stop"),
  ];

  it("keeps the tool rows and says each in plain words", () => {
    const found = fromSession(rows, false);
    expect(found.map((s) => [s.place, s.words])).toEqual([
      ["look", "Read list.ts"],
      ["look", "Looked for servings"],
      ["change", "Changed list.ts"],
      ["run", "Ran pytest"],
      ["web", "Searched"],
      ["web", "Opened example.com/docs"],
      ["helper", "Sent a reviewer to check it"],
      ["board", "Used the board"],
    ]);
    expect(found.map((s) => s.at)).toEqual(rows.filter((r) => r.kind === "tool").map((r) => r.at));
    expect(new Set(found.map((s) => s.id)).size).toBe(found.length);
  });

  it("carries the reason of a failed step and of no other", () => {
    const found = fromSession(rows, false);
    expect(found.filter((s) => s.mark === "failed").map((s) => [s.words, s.note])).toEqual([["Ran pytest", "failed, exit 1"]]);
    expect(found.filter((s) => s.note)).toHaveLength(1);
  });

  it("marks the last tool row as going on only while the agent runs", () => {
    expect(fromSession(rows, true).slice(-1)[0].mark).toBe("now");
    expect(fromSession(rows, true).filter((s) => s.mark === "now")).toHaveLength(1);
    expect(fromSession(rows, false).some((s) => s.mark === "now")).toBe(false);
    expect(fromSession([row(1, "Bash", "pytest", { error: true })], true)[0].mark).toBe("failed");
  });

  it("says a row without a tool in its own words", () => {
    expect(fromSession([row(1, null, null, { text: "Ran a command" })], false)[0]).toMatchObject({ place: "other", words: "Ran a command" });
  });

  it("keeps two files of one name apart", () => {
    const read = (n: number, path: string) => row(n, "Read", path);
    const found = fromSession([read(1, "a/index.ts"), read(2, "b/index.ts"), read(3, "b/index.ts")], false);
    expect(linesOf(found).map((l) => l.times)).toEqual([1, 2]);
    expect(blocks(found)[0].about).toBe("index.ts and 1 more");
  });

  it("does not name a change of folder as the command", () => {
    const [step] = fromSession([row(1, "Bash", "cd")], false);
    expect([step.words, step.on]).toEqual(["Ran a command", undefined]);
  });

  it("gives no steps for no rows", () => {
    expect(fromSession([], true)).toEqual([]);
    expect(fromSession([marker(1, "prompt")], true)).toEqual([]);
  });

  it("names a tool nobody mapped, under other tools", () => {
    const found = fromSession([row(1, "frobnicate_widget", "blue")], false);
    expect(found[0]).toMatchObject({ place: "other", words: "Used frobnicate widget blue" });
    expect(blocks(found)[0].title).toBe("Other tools");
  });

  it("does not take an unmapped connected tool for a file read because its name looks like one", () => {
    expect(fromSession([row(1, "mcp__shop__read_receipt", null)], false)[0]).toMatchObject({ place: "other", words: "Used read receipt" });
  });
});

describe("fromJob", () => {
  const job = (text: string, over: object = {}) => ({ at: AT, text, ...over });

  it("reads the tool and what it acted on out of each timeline line", () => {
    const found = fromJob(
      [
        job("read_file: /srv/notes/list.md"),
        job("search_web: seed catalogues"),
        job("run_command: pytest -q"),
        job("replace_file_content: /srv/app/main.py"),
        job("Bash: echo a: b"),
        job("TodoWrite"),
        job("mcp__server__atlas_search"),
        job("frobnicate_widget: blue"),
      ],
      false,
    );
    expect(found.map((s) => [s.place, s.words])).toEqual([
      ["look", "Read list.md"],
      ["web", "Looked for seed catalogues"],
      ["run", "Ran pytest -q"],
      ["change", "Changed main.py"],
      ["run", "Ran echo a: b"],
      ["other", "Updated its to-do list"],
      ["other", "Used atlas search"],
      ["other", "Used frobnicate widget blue"],
    ]);
  });

  it("keeps a failure and its reason, and marks the last step as going on only while it runs", () => {
    const rows = [job("Bash: pytest", { failed: true, note: "exit 1" }), job("Bash: ruff check")];
    expect(fromJob(rows, true).map((s) => [s.mark, s.note])).toEqual([
      ["failed", "exit 1"],
      ["now", undefined],
    ]);
    expect(fromJob(rows, false).map((s) => s.mark)).toEqual(["failed", "done"]);
  });
});

describe("fromChat", () => {
  const call = (name: string, over: Partial<ToolBlock> = {}): ToolBlock => ({ type: "tool", ...toolUseToToolCall({ name }), ...over });

  it("places each of the chat's tools by what it is", () => {
    const names = ["get_events", "search_emails", "create_task", "search_knowledge_base", "send_notification", "memory_update", "finance_overview"];
    expect(fromChat(names.map((n) => call(n))).map((s) => s.place)).toEqual(["calendar", "email", "tasks", "notes", "phone", "memory", "money"]);
  });

  it("keeps the label the chat already shows, with no time", () => {
    const tool = call("get_events", { label: "get events · day: Friday" });
    expect(fromChat([tool])[0]).toMatchObject({ words: "get events · day: Friday", at: null, mark: "done" });
  });

  it("marks a tool still running and one that failed with its reason", () => {
    const found = fromChat([
      call("send_email", { status: "error", error: "No recipient" }),
      { type: "tool", ...toolCallPending("get_events") },
    ]);
    expect(found.map((s) => [s.mark, s.note])).toEqual([
      ["failed", "No recipient"],
      ["now", undefined],
    ]);
  });

  it("leaves nothing going on once the answer was stopped", () => {
    expect(fromChat([{ type: "tool", ...toolCallPending("get_events") }], false)[0].mark).toBe("done");
  });

  it("does not file a tool nobody mapped under tasks", () => {
    const found = fromChat([call("frobnicate_widget")]);
    expect(found[0].place).toBe("other");
    expect(blocks(found)[0].title).toBe("Other tools");
  });
});
