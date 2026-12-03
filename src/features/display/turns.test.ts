import { describe, expect, it } from "vitest";

import type { RawMessage } from "@/api/conversations";
import { exchangesFromConversation, keepRecent, KEPT_EXCHANGES, newExchange, spokenQuestion } from "./turns";

const asked = (n: number) => newExchange(`q${n}`, n);

describe("keepRecent", () => {
  it("keeps the newest exchanges, oldest first", () => {
    const six = [1, 2, 3, 4, 5, 6].map(asked);
    expect(keepRecent(six).map((e) => e.question)).toEqual(["q3", "q4", "q5", "q6"]);
    expect(KEPT_EXCHANGES).toBe(4);
  });

  it("leaves a short thread alone", () => {
    const two = [1, 2].map(asked);
    expect(keepRecent(two)).toBe(two);
  });
});

const row = (role: string, content: RawMessage["content"], timestamp = "2026-12-03T14:00:00Z"): RawMessage => ({ role, content, timestamp });

describe("exchangesFromConversation", () => {
  it("pairs each question with its answer, without the clock line", () => {
    const out = exchangesFromConversation([
      row("user", "[Thursday, December 03, 2026 09:00 AM UTC]\nWhat's next?", "2026-12-03T09:00:00Z"),
      row("assistant", [{ type: "tool_use", name: "get_calendar", id: "t1", input: {} }]),
      row("tool", [{ type: "tool_result", tool_use_id: "t1", content: "{}" }]),
      row("assistant", [
        { type: "text", text: "The dentist at two." },
        { type: "ui_block", component: "CalendarWidget", props: { events: [] } },
      ]),
    ]);
    expect(out).toHaveLength(1);
    expect(out[0]).toMatchObject({ question: "What's next?", answer: "The dentist at two.", at: Date.parse("2026-12-03T09:00:00Z"), cut: null });
    expect(out[0].tools.map((t) => t.name)).toEqual(["get_calendar"]);
    expect(out[0].uiBlocks.map((b) => b.component)).toEqual(["CalendarWidget"]);
  });

  it("drops the [On screen] block Sazed stores ahead of a Display question", () => {
    const stored = "[On screen]\n- Next up: Dentist, 2:00 pm\n- Work, virtual, 8:30 am\nWhat's next?";
    expect(exchangesFromConversation([row("user", stored)])[0].question).toBe("What's next?");
    expect(spokenQuestion(`[Thursday, December 03, 2026 09:00 AM UTC]\n[On screen]\n* Next up: Dentist\n- Mail: 2 unread\nAbout this one`)).toBe("About this one");
    expect(spokenQuestion("[On screen] is what I said")).toBe("[On screen] is what I said");
  });

  it("keeps only the last few exchanges of a long session", () => {
    const raw = [1, 2, 3, 4, 5].flatMap((n) => [row("user", `q${n}`), row("assistant", [{ type: "text", text: `a${n}` }])]);
    expect(exchangesFromConversation(raw).map((e) => e.answer)).toEqual(["a2", "a3", "a4", "a5"]);
  });

  it("keeps a question that never got an answer", () => {
    const out = exchangesFromConversation([row("user", "Are you there?")]);
    expect(out).toMatchObject([{ question: "Are you there?", answer: "" }]);
  });
});
