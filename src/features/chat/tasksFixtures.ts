import type { CommandSummary, DoneJob, NeedsCard, WorkingJob } from "@/api/command";
import type { Message } from "@/mock/data";

export const NOW = new Date("2026-12-03T15:00:00Z");

export function needsCard(over: Partial<NeedsCard> = {}): NeedsCard {
  return {
    id: "job:j-ask",
    kind: "job",
    source: "worker",
    title: "Old date helper names: keep or rename?",
    stage: "needs_me",
    next: "Answer the question",
    updated_at: "2026-12-03T14:50:00Z",
    repo: "sazed-frontend",
    item_type: null,
    effort: null,
    impact: null,
    rank: null,
    workstream_id: null,
    actions: [],
    job_id: "j-ask",
    job_status: "needs_input",
    ci_state: null,
    fix_count: null,
    pr_number: null,
    pr_url: null,
    pr_draft: null,
    plan_id: null,
    plan_section: null,
    plan_version: null,
    question: "Keep the old names or rename them?",
    ...over,
  };
}

export function workingJob(over: Partial<WorkingJob> = {}): WorkingJob {
  return {
    kind: "job",
    job_id: "j-run",
    title: "Fix the voice lag on the Display",
    status: "running",
    agent: "claude",
    model: "sonnet",
    profile: "code",
    repo: "sazed-frontend",
    steps: ["Edit: /repo/src/features/display/voiceTiming.ts"],
    tools: 4,
    elapsed_s: 720,
    timeout_s: 3600,
    actions: [],
    ...over,
  };
}

export function doneJob(over: Partial<DoneJob> = {}): DoneJob {
  return {
    job_id: "j-fail",
    title: "Finance checks",
    status: "failed",
    repo: "finance",
    finished_at: "2026-12-03T13:00:00Z",
    ...over,
  };
}

export function command(over: Partial<CommandSummary> = {}): CommandSummary {
  return {
    needs: [],
    working: [],
    done: { succeeded: 0, failed: 0, latest: [], window_hours: 24 },
    ...over,
  };
}

export const CONFIRM_PROPS = {
  tool: "send_email",
  title: "Send the email to Mom?",
  details: [{ label: "To", value: "mom@example.com" }],
};

/** A conversation that ends on Sazed asking to approve a tool call. */
export function waitingOnApproval(): Message[] {
  return [
    { role: "user", content: "Email Mom the flight time." },
    {
      role: "assistant",
      content: "",
      blocks: [
        { type: "text", content: "Here is the draft." },
        { type: "ui", component: "ConfirmCard", props: CONFIRM_PROPS },
      ],
    },
  ];
}
