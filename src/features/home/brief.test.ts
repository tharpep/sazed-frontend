import { describe, expect, it } from "vitest";

import type { CardAction, CommandSummary, DoneJob, NeedsCard } from "@/api/command";
import type { ProjectCard } from "@/api/projects";
import type { Session } from "@/api/sessions";
import { buildBrief } from "./brief";

const action = (id: CardAction["id"]): CardAction => ({ id, label: id, takes_text: id === "answer" || id === "steer" });

function needs(id: string, over: Partial<NeedsCard> = {}): NeedsCard {
  return {
    id,
    kind: "job",
    title: id,
    stage: "needs_me",
    next: "",
    actions: [],
    question: null,
    job_status: null,
    ...over,
  } as NeedsCard;
}

function session(id: string, question: string | null): Session {
  return {
    session_id: id,
    repo: "sazed",
    card: null,
    question: question === null ? null : { text: question, agent_id: null, asked_at: "2026-12-05T10:00:00Z" },
  } as Session;
}

function command(over: Partial<CommandSummary> = {}): CommandSummary {
  return { needs: [], working: [], done: { succeeded: 0, failed: 0, latest: [], window_hours: 24 }, ...over };
}

function done(id: string, doneAt: string | null, stage: ProjectCard["stage"] = "done"): ProjectCard {
  return { id, title: id, stage, done_at: doneAt } as ProjectCard;
}

const SINCE = Date.parse("2026-12-05T08:00:00Z");

const placeOf = (card: NeedsCard): string => {
  const brief = buildBrief(command({ needs: [card] }), [], SINCE);
  const ask = brief.asks[0];
  if (ask && ask.reply !== "session") return ask.reply;
  if (brief.stuck.length) return "stuck";
  if (brief.waiting.readyToMerge.length) return "merge";
  return "lost";
};

describe("buildBrief needs mapping", () => {
  it.each<[string, Partial<NeedsCard>, string]>([
    ["an answer action", { actions: [action("answer"), action("stop")] }, "answer"],
    ["a job waiting on input with no actions", { job_status: "needs_input" }, "answer"],
    ["a question alone", { question: "Which branch?" }, "answer"],
    ["a waiting dispatch item", { kind: "dispatch", question: "Pick a model", next: "Answer its question in the plan" }, "answer"],
    ["an approve action", { actions: [action("approve"), action("decline")], job_status: "needs_approval" }, "approve"],
    ["a dispatch job waiting on approval offering only decline", { actions: [action("decline")], job_status: "needs_approval" }, "approve"],
    ["a merge action", { actions: [action("merge")], next: "Ready to merge" }, "merge"],
    ["a session card ready to merge", { job_id: null, next: "Ready to merge" }, "merge"],
    ["a failed job", { job_status: "failed", next: "The job stopped; retry or dismiss it" }, "stuck"],
    ["a timed out job", { job_status: "timed_out" }, "stuck"],
    ["a cancelled job", { job_status: "cancelled" }, "stuck"],
    ["a paused job", { job_status: "paused", actions: [action("resume"), action("stop")] }, "stuck"],
    ["failed checks", { job_status: "succeeded", ci_state: "failure" }, "stuck"],
    ["no pull request", { job_status: "succeeded", next: "Finished with no PR; read the result" }, "stuck"],
    ["a failed or blocked dispatch item", { kind: "dispatch", next: "Fix the plan and run it again" }, "stuck"],
    ["a dispatch item with a blank line", { kind: "dispatch", question: "  " }, "stuck"],
  ])("places %s", (_name, over, place) => {
    expect(placeOf(needs("c", over))).toBe(place);
  });

  it("trusts the server's actions over a status string", () => {
    expect(placeOf(needs("c", { job_status: "failed", actions: [action("answer")] }))).toBe("answer");
    expect(placeOf(needs("c", { job_status: "failed", actions: [action("approve")] }))).toBe("approve");
    expect(placeOf(needs("c", { next: "Draft PR", actions: [action("merge")] }))).toBe("merge");
  });

  it("puts every needs card in exactly one group, none lost and none doubled", () => {
    const cards = [
      needs("ask", { job_status: "needs_input", question: "Q?" }),
      needs("fail", { job_status: "failed" }),
      needs("approve", { actions: [action("approve")] }),
      needs("merge", { next: "Ready to merge" }),
      needs("dispatch-wait", { kind: "dispatch", question: "Q2?" }),
      needs("dispatch-fail", { kind: "dispatch" }),
      needs("paused", { job_status: "paused" }),
    ];
    const brief = buildBrief(command({ needs: cards }), [], SINCE);
    const placed = [
      ...brief.asks.flatMap((a) => (a.reply === "session" ? [] : [a.card.id])),
      ...brief.stuck.map((c) => c.id),
      ...brief.waiting.readyToMerge.map((c) => c.id),
    ];
    expect([...placed].sort()).toEqual(cards.map((c) => c.id).sort());
  });
});

describe("buildBrief asks", () => {
  it("lists needs cards in server order, then session questions", () => {
    const brief = buildBrief(
      command({
        needs: [needs("b", { actions: [action("approve")] }), needs("a", { question: "Why?" }), needs("x", { job_status: "failed" })],
        sessions: [session("s1", "Merge now?"), session("s2", null)],
      }),
      [],
      SINCE
    );
    expect(brief.asks.map((a) => [a.id, a.reply, a.question])).toEqual([
      ["b", "approve", null],
      ["a", "answer", "Why?"],
      ["session:s1", "session", "Merge now?"],
    ]);
  });

  it("carries the source card or session for the sheet", () => {
    const card = needs("a", { title: "Fix login", question: "Which provider?" });
    const s = { ...session("s1", "Go?"), card: { id: "k", title: "Linked card", stage: "doing", next: "" } };
    const [cardAsk, sessionAsk] = buildBrief(command({ needs: [card], sessions: [s] }), [], SINCE).asks;
    expect(cardAsk).toMatchObject({ title: "Fix login", card });
    expect(sessionAsk).toMatchObject({ title: "Linked card", session: s });
  });
});

describe("buildBrief shipped", () => {
  it("keeps done cards strictly after since, newest first, and skips invalid times", () => {
    const cards = [
      done("at-since", "2026-12-05T08:00:00Z"),
      done("before", "2026-12-05T07:59:59Z"),
      done("later", "2026-12-05T09:00:00Z"),
      done("latest", "2026-12-05T11:00:00+01:00"),
      done("just-after", "2026-12-05T08:00:01Z"),
      done("invalid", "not a date"),
      done("missing", null),
      done("open", "2026-12-05T09:30:00Z", "doing"),
    ];
    expect(buildBrief(command(), cards, SINCE).shipped.map((c) => c.id)).toEqual(["latest", "later", "just-after"]);
  });

  it("reads the server's microsecond timestamps", () => {
    const cards = [done("micro", "2026-12-05T08:00:00.123456+00:00"), done("micro-before", "2026-12-05T07:59:59.999999+00:00")];
    expect(buildBrief(command(), cards, SINCE).shipped.map((c) => c.id)).toEqual(["micro"]);
  });
});

describe("buildBrief waiting and counts", () => {
  it("treats absent optional fields as empty or zero", () => {
    const brief = buildBrief(command(), [], SINCE);
    expect(brief).toEqual({
      asks: [],
      stuck: [],
      failedWithoutCard: [],
      shipped: [],
      waiting: { readyToMerge: [], plansToApprove: [], readyToStart: 0 },
      askCount: 0,
      waitingCount: 0,
    });
  });

  it("counts asks and everything waiting", () => {
    const plan = { id: "p", title: "Plan", next: "Plan to approve" } as ProjectCard;
    const brief = buildBrief(
      command({
        needs: [needs("m", { next: "Ready to merge" }), needs("q", { question: "Q?" }), needs("f", { job_status: "failed" })],
        sessions: [session("s", "Go?")],
        plans_to_approve: [plan],
        ready_to_start: 3,
      }),
      [],
      SINCE
    );
    expect(brief.waiting.plansToApprove).toEqual([plan]);
    expect(brief.askCount).toBe(2);
    expect(brief.waitingCount).toBe(5);
  });

});

describe("buildBrief failed jobs without a card", () => {
  const finished = (job_id: string, status: DoneJob["status"], finished_at: string): DoneJob => ({
    job_id,
    title: job_id,
    status,
    repo: null,
    finished_at,
  });

  it("keeps failed and timed out jobs after since that are not already needs cards", () => {
    const brief = buildBrief(
      command({
        needs: [needs("card", { job_id: "on-board", job_status: "failed" })],
        done: {
          succeeded: 1,
          failed: 4,
          latest: [
            finished("chat-job", "failed", "2026-12-05T09:00:00Z"),
            finished("slow", "timed_out", "2026-12-05T10:00:00.5+00:00"),
            finished("fine", "succeeded", "2026-12-05T09:30:00Z"),
            finished("old", "failed", "2026-12-05T07:00:00Z"),
            finished("on-board", "failed", "2026-12-05T09:15:00Z"),
          ],
          window_hours: 24,
        },
      }),
      [],
      SINCE
    );
    expect(brief.failedWithoutCard.map((j) => j.job_id)).toEqual(["chat-job", "slow"]);
    expect(brief.stuck.map((c) => c.id)).toEqual(["card"]);
  });
});
