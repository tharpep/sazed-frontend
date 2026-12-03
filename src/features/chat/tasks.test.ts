import { describe, expect, it } from "vitest";

import { pendingApproval, taskGroups, tasksLabel } from "./tasks";
import { command, doneJob, needsCard, NOW, waitingOnApproval, workingJob } from "./tasksFixtures";

describe("taskGroups", () => {
  it("puts a question under waiting, a running job under running and a failed job under failed", () => {
    const groups = taskGroups(
      command({
        needs: [needsCard()],
        working: [workingJob()],
        done: { succeeded: 1, failed: 1, latest: [doneJob(), doneJob({ job_id: "j-ok", status: "succeeded" })], window_hours: 24 },
      }),
      NOW
    );
    expect(groups.waiting.map((r) => [r.title, r.line, r.meta])).toEqual([
      ["Old date helper names: keep or rename?", "Keep the old names or rename them?", "10m"],
    ]);
    expect(groups.running.map((r) => [r.title, r.line, r.meta])).toEqual([
      ["Fix the voice lag on the Display", "src/features/display/voiceTiming.ts", "12m"],
    ]);
    expect(groups.failed.map((r) => [r.title, r.line])).toEqual([["Finance checks", "Failed"]]);
  });

  it("counts a failed card that waits on Pryce once, as failed", () => {
    const card = needsCard({ id: "job:j-fail", job_id: "j-fail", job_status: "failed", question: null, next: "Read the log" });
    const groups = taskGroups(command({ needs: [card], done: { succeeded: 0, failed: 1, latest: [doneJob()], window_hours: 24 } }), NOW);
    expect(groups.waiting).toEqual([]);
    expect(groups.failed.map((r) => r.line)).toEqual(["Read the log"]);
  });

  it("asks for plan approvals under waiting", () => {
    const plan = { ...needsCard({ id: "item:b1", kind: "item", job_id: null }), kind: "item" as const, actions: [] };
    const groups = taskGroups(command({ plans_to_approve: [plan] }), NOW);
    expect(groups.waiting.map((r) => r.title)).toEqual(["Approve the plan: Old date helper names: keep or rename?"]);
  });

  it("is empty with nothing waiting, running or failed, and before the first load", () => {
    expect(taskGroups(command(), NOW)).toEqual({ waiting: [], running: [], failed: [] });
    expect(taskGroups(null, NOW)).toEqual({ waiting: [], running: [], failed: [] });
  });
});

describe("pendingApproval", () => {
  it("finds the approval a conversation ends on", () => {
    expect(pendingApproval(waitingOnApproval())?.props.title).toBe("Send the email to Mom?");
  });

  it("drops it once answered", () => {
    expect(pendingApproval([...waitingOnApproval(), { role: "user", content: "yes" }])).toBeNull();
  });

  it("drops it once expired", () => {
    const messages = waitingOnApproval();
    const block = messages[1].blocks![1];
    if (block.type === "ui") block.props = { ...block.props, expires_at: "2026-12-03T14:00:00Z" };
    expect(pendingApproval(messages, NOW.getTime())).toBeNull();
  });
});

describe("tasksLabel", () => {
  it("names how many tasks and how many need Pryce", () => {
    const groups = taskGroups(command({ needs: [needsCard()], working: [workingJob()] }), NOW);
    expect(tasksLabel(groups, 1)).toBe("3 tasks, 2 need you");
    expect(tasksLabel(taskGroups(command({ working: [workingJob()] }), NOW), 0)).toBe("1 task");
    expect(tasksLabel(taskGroups(command(), NOW), 0)).toBe("No tasks");
  });
});
