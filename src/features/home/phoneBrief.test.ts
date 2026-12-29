import { describe, expect, it } from "vitest";

import type { CardAction, CommandSummary, DoneJob, NeedsCard } from "@/api/command";
import type { ProjectCard } from "@/api/projects";
import type { Session } from "@/api/sessions";
import { buildBrief, type Ask, type Waiting } from "./brief";
import {
  askBody,
  askSheet,
  askTotal,
  badgeCount,
  confirmationsTitle,
  countsLine,
  failedWord,
  prLink,
  shownAt,
  stuckTarget,
  waitingLine,
} from "./phoneBrief";

const action = (id: CardAction["id"]): CardAction => ({ id, label: id, takes_text: id === "answer" || id === "steer" });

function card(over: Partial<NeedsCard> = {}): NeedsCard {
  return { id: "c", kind: "job", title: "c", stage: "needs_me", next: "", actions: [], question: null, job_status: null, ...over } as NeedsCard;
}

function cardAsk(reply: "answer" | "approve", over: Partial<NeedsCard> = {}, question: string | null = null): Ask {
  const c = card(over);
  return { id: c.id, title: c.title, question, reply, card: c };
}

function sessionAsk(question: string): Ask {
  return { id: "session:s", title: "s", question, reply: "session", session: { session_id: "s" } as Session };
}

describe("askTotal", () => {
  it.each([
    [0, 0, 0, 0],
    [3, 0, 0, 3],
    [0, 2, 0, 2],
    [0, 0, 1, 1],
    [2, 5, 0, 7],
    [2, 3, 4, 9],
  ])("adds %i asks, %i confirmations and %i held actions: %i", (askCount, confirmations, held, total) => {
    expect(askTotal({ askCount }, confirmations, held)).toBe(total);
  });

  it("counts one held action once, with no confirmations", () => {
    expect(askTotal({ askCount: 2 }, 0, 1)).toBe(askTotal({ askCount: 2 }, 0, 0) + 1);
  });
});

describe("askSheet", () => {
  it.each<[string, Ask, string]>([
    ["an answer on a job", cardAsk("answer", { kind: "job" }), "answer"],
    ["an answer on a dispatch item", cardAsk("answer", { kind: "dispatch" }), "plan"],
    ["an approve the card offers", cardAsk("approve", { actions: [action("approve"), action("decline")], job_id: "j1" }), "approve"],
    ["an approve the card does not offer, with a job", cardAsk("approve", { actions: [action("decline")], job_id: "j1" }), "job"],
    ["a session question", sessionAsk("Proceed?"), "session"],
  ])("opens the %s as %s", (_name, ask, sheet) => {
    expect(askSheet(ask)).toBe(sheet);
  });

  it("falls back to approve when the card offers none and has no job to open", () => {
    expect(askSheet(cardAsk("approve", { actions: [action("decline")], job_id: null }))).toBe("approve");
    expect(askSheet(cardAsk("approve", { actions: [] }))).toBe("approve");
  });
});

describe("askBody", () => {
  it("shows the question, then the card's next step, then a note for the sheet", () => {
    expect(askBody(cardAsk("answer", {}, "Which branch?"))).toBe("Which branch?");
    expect(askBody(cardAsk("answer", { next: "Answer in the plan" }))).toBe("Answer in the plan");
    expect(askBody(cardAsk("answer", { kind: "job" }))).toBe("Waits for your answer");
    expect(askBody(cardAsk("answer", { kind: "dispatch" }))).toBe("Answered in its plan");
    expect(askBody(cardAsk("approve", { actions: [action("approve")] }))).toBe("Waits for your approval");
  });

  it("shows a session's question, or says one waits in the terminal", () => {
    expect(askBody(sessionAsk("Proceed?"))).toBe("Proceed?");
    expect(askBody(sessionAsk(""))).toBe("A question is waiting in the terminal.");
  });
});

describe("countsLine", () => {
  it("omits the asks part at zero and counts them otherwise", () => {
    expect(countsLine(3, 0)).toBe("3 running");
    expect(countsLine(0, 0)).toBe("0 running");
    expect(countsLine(2, 1)).toBe("2 running · 1 asks you");
    expect(countsLine(0, 4)).toBe("0 running · 4 asks you");
  });
});

describe("waitingLine", () => {
  const waiting = (merge: number, plans: number, start: number): Waiting => ({
    readyToMerge: Array.from({ length: merge }, (_, i) => card({ id: `m${i}` })),
    plansToApprove: Array.from({ length: plans }, (_, i) => ({ id: `p${i}` }) as ProjectCard),
    readyToStart: start,
  });

  it.each<[number, number, number, string]>([
    [1, 3, 2, "1 pull request · 3 plans · 2 ready to start"],
    [2, 1, 1, "2 pull requests · 1 plan · 1 ready to start"],
    [0, 3, 2, "3 plans · 2 ready to start"],
    [1, 0, 2, "1 pull request · 2 ready to start"],
    [1, 3, 0, "1 pull request · 3 plans"],
    [0, 0, 4, "4 ready to start"],
    [0, 1, 0, "1 plan"],
    [2, 0, 0, "2 pull requests"],
    [0, 0, 0, ""],
  ])("lists %i merges, %i plans and %i ready as %j", (merge, plans, start, line) => {
    expect(waitingLine(waiting(merge, plans, start))).toBe(line);
  });
});

describe("confirmationsTitle", () => {
  it("is singular for one and plural otherwise", () => {
    expect(confirmationsTitle(1)).toBe("1 confirmation waits in chat");
    expect(confirmationsTitle(2)).toBe("2 confirmations wait in chat");
  });
});

describe("stuckTarget", () => {
  it.each<[string, Partial<NeedsCard>, string]>([
    ["a card with a job", { job_id: "j1", kind: "job" }, "job"],
    ["a dispatch card that has a job", { job_id: "j1", kind: "dispatch" }, "job"],
    ["a dispatch card without a job", { job_id: null, kind: "dispatch" }, "plan"],
    ["a session card without a job", { job_id: null, kind: "job" }, "card"],
  ])("opens %s as its %s", (_name, over, target) => {
    expect(stuckTarget(card(over))).toBe(target);
  });
});

describe("failedWord", () => {
  it.each<[string, Pick<DoneJob, "status" | "repo">, string]>([
    ["failed with a repo", { status: "failed", repo: "sazed" }, "Failed · sazed"],
    ["failed without a repo", { status: "failed", repo: null }, "Failed"],
    ["timed out with a repo", { status: "timed_out", repo: "sazed" }, "Timed out · sazed"],
    ["timed out without a repo", { status: "timed_out", repo: null }, "Timed out"],
  ])("words a job that %s", (_name, job, word) => {
    expect(failedWord(job)).toBe(word);
  });
});

describe("prLink", () => {
  it("prefers pr_url, then the pull request snapshot, then none", () => {
    expect(prLink({ pr_url: "https://x/1", pr: { url: "https://x/2" } as NeedsCard["pr"] })).toBe("https://x/1");
    expect(prLink({ pr_url: null, pr: { url: "https://x/2" } as NeedsCard["pr"] })).toBe("https://x/2");
    expect(prLink({ pr_url: null, pr: null })).toBeNull();
    expect(prLink({ pr_url: null })).toBeNull();
  });
});

describe("badgeCount", () => {
  const ask = (id: string, over: Partial<NeedsCard> = {}) =>
    ({ id, kind: "job", title: id, stage: "needs_me", next: "", actions: [], question: null, job_status: null, ...over }) as NeedsCard;
  const command = (needs: NeedsCard[], sessions: Session[] = []): CommandSummary => ({
    needs,
    working: [],
    done: { succeeded: 0, failed: 0, latest: [], window_hours: 24 },
    sessions,
  });

  it("is the page's asks-you count whatever the marker and the board hold", () => {
    const c = command(
      [ask("q", { job_status: "needs_input" }), ask("a", { job_status: "needs_approval" }), ask("f", { job_status: "failed" })],
      [{ session_id: "s", started_at: "2026-12-08T09:00:00Z", status: "working", question: { text: "Go?", agent_id: null, asked_at: "2026-12-08T10:00:00Z" } } as Session]
    );
    const done = [{ id: "d", title: "d", stage: "done", done_at: "2026-12-08T11:00:00Z" } as ProjectCard];
    for (const since of [0, Date.parse("2026-12-08T10:30:00Z"), Date.now()]) {
      expect(badgeCount(c, 2, 1)).toBe(askTotal(buildBrief(c, done, since), 2, 1));
    }
    expect(badgeCount(c, 2, 1)).toBe(6);
  });

  it("leaves stuck jobs off the badge", () => {
    expect(badgeCount(command([ask("f", { job_status: "failed" }), ask("p", { job_status: "paused" })]), 0, 0)).toBe(0);
  });
});

describe("shownAt", () => {
  it.each<[number | null, number | null, number | null]>([
    [null, null, null],
    [100, null, null],
    [null, 100, null],
    [100, 200, 100],
    [300, 200, 200],
  ])("command %s and board %s show data from %s", (command, cards, expected) => {
    expect(shownAt(command, cards)).toBe(expected);
  });
});
