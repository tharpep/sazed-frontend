// @vitest-environment happy-dom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/api/client", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/api/client")>()),
  apiFetch: vi.fn(),
}));

import { apiFetch } from "@/api/client";
import type { JobDetail, JobStatus } from "@/api/jobs";

import { JobSheet } from "./JobSheet";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const NOW = Date.parse("2030-06-01T00:00:00Z");
const ago = (s: number) => new Date(NOW - s * 1000).toISOString();

const QUESTION = "Which of the two list layouts should it keep?";
const RESULT = "Both tools sync offline.";
const PROMPT = "Research this question about note tools.";

const events = [
  { at: ago(60), event: { type: "assistant", message: { content: [{ type: "tool_use", id: "a", name: "WebSearch", input: { query: "offline note tools" } }] } } },
  { at: ago(50), event: { type: "assistant", message: { content: [{ type: "tool_use", id: "b", name: "Bash", input: { command: "pytest" } }] } } },
];
const timeline = [
  { at: ago(60), text: "WebSearch: offline note tools" },
  { at: ago(50), text: "Bash: pytest" },
];
const STEPS = ["Looked for offline note tools", "Ran pytest"];

const job = (status: JobStatus, over: Partial<JobDetail> = {}): JobDetail => ({
  id: "j-1",
  kind: "research",
  agent: "agy",
  model: "model-a",
  profile: "research_quick",
  title: "Compare note tools",
  status,
  requested_by: "console",
  parent_id: null,
  created_at: ago(120),
  started_at: status === "queued" || status === "needs_approval" ? null : ago(105),
  finished_at: ["succeeded", "failed", "cancelled", "timed_out"].includes(status) ? ago(0) : null,
  error: null,
  prompt: PROMPT,
  params: { question: "Which note tool syncs offline?", depth: "quick", save_to_kb: false },
  result: null,
  meta: {},
  events,
  timeline,
  heartbeat_at: status === "running" ? ago(10) : null,
  question: null,
  ...over,
});

const unstarted = { events: [], timeline: [] };

const CASES: Record<JobStatus, JobDetail> = {
  queued: job("queued", unstarted),
  needs_approval: job("needs_approval", unstarted),
  needs_input: job("needs_input", { question: QUESTION, meta: { question: QUESTION }, result: `I compared both.\n\nNEEDS_INPUT: ${QUESTION}` }),
  running: job("running"),
  succeeded: job("succeeded", { result: RESULT }),
  failed: job("failed", { error: "stopped at the 30-tool-call cap" }),
  cancelled: job("cancelled"),
  timed_out: job("timed_out", { error: "hit the job timeout" }),
  paused: job("paused", { error: "hit the job timeout", meta: { pause_reason: "timed_out" } }),
};

let root: Root;
let host: HTMLDivElement;
const onOpenJob = vi.fn();
const onChanged = vi.fn();

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(NOW);
  vi.mocked(apiFetch).mockReset();
  onOpenJob.mockReset();
  onChanged.mockReset();
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
});

afterEach(() => {
  act(() => root.unmount());
  document.body.innerHTML = "";
  vi.useRealTimers();
});

async function settle() {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(0);
  });
}

async function open(shown: JobDetail) {
  vi.mocked(apiFetch).mockImplementation(async (_path: string, init?: RequestInit) =>
    structuredClone(init?.method === "POST" ? { ...shown, id: "j-2" } : shown),
  );
  await act(async () => {
    root.render(<JobSheet jobId={shown.id} onClose={() => undefined} onChanged={onChanged} onOpenJob={onOpenJob} />);
  });
  await settle();
}

const clean = (el: Element | null | undefined) => (el?.textContent ?? "").replace(/\s+/g, " ").trim();
const panel = () => document.querySelector<HTMLElement>('[data-slot="detail-panel"]')!;
const header = () => panel().querySelector("header")!;
const body = () => header().nextElementSibling as HTMLElement;
const footer = () => [...panel().querySelectorAll("footer button")].map(clean);
const region = (label: string) => panel().querySelector<HTMLElement>(`section[aria-label="${label}"]`);
const said = (words: string) => clean(body()).split(words).length - 1;
const buttonsSaying = (words: string) => [...panel().querySelectorAll<HTMLElement>("button, a")].filter((b) => clean(b) === words);

function button(words: string): HTMLElement {
  const found = buttonsSaying(words);
  if (found.length !== 1) throw new Error(`expected one button "${words}", found ${found.length} in: ${clean(panel())}`);
  return found[0];
}

async function tap(words: string) {
  await act(async () => button(words).click());
  await settle();
}

const unfold = (title: string) => tap(title);

async function type(label: string, value: string) {
  const field = panel().querySelector<HTMLTextAreaElement | HTMLInputElement>(`[aria-label="${label}"]`)!;
  await act(async () => {
    Object.getOwnPropertyDescriptor(Object.getPrototypeOf(field), "value")!.set!.call(field, value);
    field.dispatchEvent(new Event("input", { bubbles: true }));
  });
}

const posts = () =>
  vi
    .mocked(apiFetch)
    .mock.calls.filter(([, init]) => (init as RequestInit | undefined)?.method === "POST")
    .map(([path, init]) => [path, (init as RequestInit).body ? JSON.parse((init as RequestInit).body as string) : undefined]);

const STATUS_WORD: Record<JobStatus, string> = {
  queued: "Queued",
  needs_approval: "Needs approval",
  needs_input: "Needs you",
  running: "Working",
  succeeded: "Done",
  failed: "Failed",
  cancelled: "Cancelled",
  timed_out: "Timed out",
  paused: "Paused",
};

const FOOTER: Record<JobStatus, string[]> = {
  queued: ["Cancel"],
  needs_approval: ["Approve", "Cancel"],
  needs_input: ["Cancel"],
  running: ["Cancel"],
  succeeded: [],
  failed: ["Run it again"],
  cancelled: [],
  timed_out: ["Run it again"],
  paused: ["Resume", "Cancel"],
};

const FOLLOW_UP: Record<JobStatus, "Answer" | "Continue" | "Redirect" | null> = {
  queued: null,
  needs_approval: null,
  needs_input: "Answer",
  running: null,
  succeeded: "Continue",
  failed: null,
  cancelled: "Redirect",
  timed_out: "Redirect",
  paused: "Redirect",
};

const FIRST: Record<JobStatus, string> = {
  queued: "Waiting for the worker…",
  needs_approval: "Waiting for your approval.",
  needs_input: QUESTION,
  running: "last heard 10s ago",
  succeeded: RESULT,
  failed: "It used all 30 of its steps before it wrote an answer.",
  cancelled: STEPS[0],
  timed_out: "It ran out of time.",
  paused: "Paused: it hit its time limit.",
};

const STATUSES = Object.keys(CASES) as JobStatus[];

describe.each(STATUSES)("a %s job's panel", (status) => {
  beforeEach(() => open(CASES[status]));

  it("says its status, and shows first what matters for it", () => {
    expect(clean(header())).toContain(STATUS_WORD[status]);
    expect(clean(body().firstElementChild)).toContain(FIRST[status]);
  });

  it("offers what can be done in that status and no more", () => {
    expect(footer()).toEqual(FOOTER[status]);
    for (const verb of ["Answer", "Continue", "Redirect"]) expect(buttonsSaying(verb)).toHaveLength(FOLLOW_UP[status] === verb ? 1 : 0);
    expect(buttonsSaying("Steer")).toHaveLength(status === "running" ? 1 : 0);
  });

  it("shows nothing twice", async () => {
    if (status === "succeeded") await tap(clean(body().querySelector('[aria-label="How it went"] button')));
    const ran = CASES[status].events!.length > 0;
    for (const words of new Set([FIRST[status], ...(ran ? STEPS : [])])) expect([words, said(words)]).toEqual([words, 1]);
  });

  it("keeps the prompt folded, and unfolds it once", async () => {
    expect(said(PROMPT)).toBe(0);
    await unfold("The prompt sent to the agent");
    expect(said(PROMPT)).toBe(1);
  });
});

describe("the question", () => {
  it("comes with its answer box, and the answer continues the job", async () => {
    await open(CASES.needs_input);
    const asks = region("Its question")!;
    expect(body().firstElementChild).toBe(asks);
    expect(clean(asks)).toContain(QUESTION);
    expect((button("Answer") as HTMLButtonElement).disabled).toBe(true);
    await type("Your answer", "  The compact one  ");
    await tap("Answer");
    expect(posts()).toEqual([["/jobs/j-1/continue", { instruction: "The compact one" }]]);
    expect(onOpenJob).toHaveBeenCalledWith("j-2");
  });

  it("is answered by one tap on a choice, which the answer below does not repeat", async () => {
    const asks = { ...CASES.needs_input, choices: ["The compact one", "The fast one"] };
    await open({ ...asks, result: `I compared both.\n\n**CHOICES: The compact one | The fast one**\nNEEDS_INPUT: ${QUESTION}` });
    expect(clean(region("Result")!)).toBe("I compared both.");
    await tap("The fast one");
    expect(posts()).toEqual([["/jobs/j-1/continue", { instruction: "The fast one" }]]);
    expect(onOpenJob).toHaveBeenCalledWith("j-2");
  });

  it("takes no tap on a choice in the first moment", async () => {
    await open({ ...CASES.needs_input, choices: ["The compact one", "The fast one"] });
    const guarded = () => button("The fast one").parentElement!.closest(".pointer-events-none") !== null;
    expect(guarded()).toBe(true);
    await act(async () => void (await vi.advanceTimersByTimeAsync(1000)));
    expect(guarded()).toBe(false);
  });

  it.each([
    ["with code", "`a.py` or `b.py`?", "NEEDS_INPUT: `a.py` or `b.py`?"],
    ["after a bold label", "Which one?", "**NEEDS_INPUT:** Which one?"],
  ])("is not repeated in the answer when it is written %s", async (_name, question, line) => {
    await open({ ...CASES.needs_input, question, result: `I compared both.\n\n${line}` });
    expect(clean(region("Result")!)).toBe("I compared both.");
  });

  it.each([
    ["swapped", `I compared both.\nNEEDS_INPUT: ${QUESTION}\nCHOICES: One way | Other way`],
    ["fenced", `I compared both.\n\n\`\`\`\nCHOICES: One way | Other way\nNEEDS_INPUT: ${QUESTION}\n\`\`\``],
  ])("leaves the answer clean when its two lines are %s", async (_name, result) => {
    await open({ ...CASES.needs_input, choices: ["One way", "Other way"], result });
    expect(clean(region("Result")!)).toBe("I compared both.");
  });

  it("keeps the offered answers in words when they got no buttons", async () => {
    await open({ ...CASES.needs_input, choices: [], result: `Done.\nCHOICES: M | L\nNEEDS_INPUT: ${QUESTION}` });
    expect(clean(region("Result")!)).toBe("Done. It offered: M | L");
  });

  it("is taken from the last line, and an earlier mention of the rule stays as written", async () => {
    await open({ ...CASES.needs_input, result: `The rule says:\n\nNEEDS_INPUT: ask once\n\nNEEDS_INPUT: ${QUESTION}` });
    expect(clean(region("Result")!)).toContain("NEEDS_INPUT: ask once");
    expect(said(QUESTION)).toBe(1);
  });

  it("stays whole in the answer when the question above it is cut short", async () => {
    await open({ ...CASES.needs_input, question: QUESTION.slice(0, 10) });
    expect(clean(region("Result")!)).toContain(`It asked: ${QUESTION}`);
  });

  it("reads in plain words in the answer of a job that is over", async () => {
    await open({ ...CASES.cancelled, result: `I compared both.\n\nNEEDS_INPUT: ${QUESTION}` });
    expect(clean(region("Result")!)).toContain(`It asked: ${QUESTION}`);
  });
});

describe("the buttons", () => {
  it("approves a job that waits for approval", async () => {
    await open(CASES.needs_approval);
    await tap("Approve");
    expect(posts()).toEqual([["/jobs/j-1/approve", undefined]]);
    expect(onChanged).toHaveBeenCalled();
  });

  it("cancels a running job", async () => {
    await open(CASES.running);
    await tap("Cancel");
    expect(posts()).toEqual([["/jobs/j-1/cancel", undefined]]);
    expect(onChanged).toHaveBeenCalled();
  });

  it("resumes a paused job and opens the job that carries on", async () => {
    await open(CASES.paused);
    await tap("Resume");
    expect(posts()).toEqual([["/jobs/j-1/resume", undefined]]);
    expect(onOpenJob).toHaveBeenCalledWith("j-2");
  });

  it("steers a running job", async () => {
    await open(CASES.running);
    await tap("Steer");
    const field = panel().querySelector("form input")!.getAttribute("aria-label")!;
    await type(field, "Look at the docs first");
    await tap("Send");
    expect(posts()).toEqual([["/board/job%3Aj-1/actions/steer", { text: "Look at the docs first" }]]);
  });

  it.each([
    ["succeeded", "Continue"],
    ["cancelled", "Redirect"],
    ["timed_out", "Redirect"],
    ["paused", "Redirect"],
  ] as const)("sends a %s job on with %s", async (status, verb) => {
    await open(CASES[status]);
    await type("What should it do next?", "Also compare the prices");
    await tap(verb);
    expect(posts()).toEqual([["/jobs/j-1/continue", { instruction: "Also compare the prices" }]]);
    expect(onOpenJob).toHaveBeenCalledWith("j-2");
  });

  it("runs a failed job again and opens the new one", async () => {
    await open(CASES.failed);
    await tap("Run it again");
    expect(posts()).toEqual([["/jobs/research", { question: "Which note tool syncs offline?", depth: "quick", save_to_kb: false, model: "model-a" }]]);
    expect(onOpenJob).toHaveBeenCalledWith("j-2");
  });

  it("leaves Run it again out for a kind the API cannot start the same way", async () => {
    await open(job("failed", { kind: "second_opinion", params: {} }));
    expect(buttonsSaying("Run it again")).toHaveLength(0);
    expect(region("What went wrong")).not.toBeNull();
  });
});

describe("what it says", () => {
  it("shows the whole of a long error in a fold", async () => {
    await open(job("failed", { error: "git clone failed\nfatal: no such remote" }));
    expect(said("git clone failed")).toBe(1);
    expect(said("fatal: no such remote")).toBe(0);
    await unfold("The whole error");
    expect(said("fatal: no such remote")).toBe(1);
  });

  it("puts what went wrong above a partial answer", async () => {
    await open(job("failed", { error: "hit the job timeout", result: RESULT }));
    const [wrong, result] = [region("What went wrong")!, region("Result")!];
    expect(wrong.compareDocumentPosition(result) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it("folds an answer that is only JSON under The raw answer", async () => {
    await open(job("succeeded", { result: '{"found":2}' }));
    expect(region("Result")).toBeNull();
    expect(said('"found"')).toBe(0);
    await unfold("The raw answer");
    expect(said('"found": 2')).toBe(1);
  });

  it("says so when it finished without an answer or a pull request", async () => {
    await open(job("succeeded"));
    expect(said("It finished without saying what changed.")).toBe(1);
  });

  it("keeps a finished job's steps folded until asked", async () => {
    await open(CASES.succeeded);
    expect(said("Ran pytest")).toBe(0);
    const went = region("How it went")!.querySelector("button")!;
    expect(clean(went)).toContain("2 steps in 1m 45s");
    await act(async () => went.click());
    expect(said("Ran pytest")).toBe(1);
  });

  it("shows a step that did not work with its reason", async () => {
    const failedResult = { at: ago(40), event: { type: "user", message: { content: [{ type: "tool_result", tool_use_id: "b", content: "Exit code 1", is_error: true }] } } };
    await open(job("running", { events: [...events, failedResult] }));
    expect(said("Ran pytest")).toBe(1);
    expect(said("Exit code 1")).toBe(1);
  });

  it("warns when a running job has not been heard from", async () => {
    await open(job("running", { heartbeat_at: ago(600) }));
    expect(clean(body().firstElementChild)).toBe("last heard 10 min ago");
    expect(body().firstElementChild!.classList.contains("text-warn")).toBe(true);
  });

  it.each([
    [{ pause_reason: "tool_cap" as const }, "Paused: it hit its tool-call cap. It hadn't changed any files yet."],
    [
      { pause_reason: "shutdown" as const, pr_url: "https://example.com/recipes/pull/41" },
      "Paused: the worker restarted. Its work so far is on the draft PR.",
    ],
  ])("says why a job paused (%j)", async (meta, words) => {
    await open(job("paused", { meta }));
    expect(said(words)).toBe(1);
  });

  it("links the pull request, says how its CI stands and opens the fix-up", async () => {
    const pr = "https://example.com/recipes/pull/41";
    await open(job("succeeded", { kind: "code_task", result: RESULT, meta: { pr_url: pr, pr_number: 41, ci_state: "fixing", ci_fix_job: "j-9" } }));
    const link = button("Open pull request #41 on GitHub");
    expect(link.getAttribute("href")).toBe(pr);
    expect(said("CI failed; a fix-up job is working on the same PR.")).toBe(1);
    await tap("Open the fix-up");
    expect(onOpenJob).toHaveBeenCalledWith("j-9");
  });

  it("calls a draft pull request a draft and gives it no CI line", async () => {
    await open(job("paused", { kind: "code_task", meta: { pr_url: "https://example.com/recipes/pull/41", pr_number: 41, pr_draft: true } }));
    expect(button("Open draft pull request #41 on GitHub")).toBeTruthy();
    expect(clean(body())).not.toContain("CI");
  });
});

describe("a dispatch job", () => {
  const params = {
    plan_id: "tidy-v1",
    repo: "example/recipes",
    plan: { id: "tidy-v1", tasks: [{ id: "t1", goal: "Sort the recipe list", done: "it is sorted", owns: ["list.py"] }] },
  };
  const dispatch = (status: JobStatus, over: Partial<JobDetail> = {}) => job(status, { kind: "dispatch", params, ...unstarted, ...over });

  it("previews the plan to approve, and keeps the full plan folded", async () => {
    await open(dispatch("needs_approval"));
    expect(region("Dispatch plan")).not.toBeNull();
    expect(said("Sort the recipe list")).toBe(1);
    expect(footer()).toEqual(["Approve", "Cancel"]);
    await unfold("The full plan");
    expect(said('"plan"')).toBe(1);
  });

  it.each(["succeeded", "cancelled", "timed_out", "paused"] as const)("cannot be continued, resumed or run again once %s", async (status) => {
    await open(dispatch(status));
    for (const verb of ["Continue", "Redirect", "Resume", "Run it again"]) expect(buttonsSaying(verb)).toHaveLength(0);
  });

  it("says its pull request was opened as a draft", async () => {
    await open(dispatch("succeeded", { meta: { pr_url: "https://example.com/recipes/pull/7", pr_number: 7 } }));
    expect(button("Open pull request #7 (opened as a draft)")).toBeTruthy();
  });
});
