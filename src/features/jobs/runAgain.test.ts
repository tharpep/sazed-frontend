import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/api/client", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/api/client")>()),
  apiFetch: vi.fn(),
}));

import { apiFetch } from "@/api/client";
import type { JobDetail } from "@/api/jobs";

import { runAgain } from "./runAgain";

const job = (over: Partial<JobDetail>): JobDetail => ({
  id: "j-1",
  kind: "research",
  agent: "agy",
  model: "model-a",
  profile: "research_deep",
  title: "Compare note tools",
  status: "failed",
  requested_by: "console",
  parent_id: null,
  created_at: "2030-06-01T00:00:00Z",
  started_at: null,
  finished_at: null,
  error: "hit the job timeout",
  prompt: "Research this question.",
  params: {},
  result: null,
  meta: {},
  ...over,
});

const research = (params: object = {}, over: Partial<JobDetail> = {}) =>
  job({ params: { question: "Which note tool syncs offline?", depth: "deep", save_to_kb: true, timeout_s: 900, ...params }, ...over });

const codeTask = (params: object = {}, over: Partial<JobDetail> = {}) =>
  job({
    kind: "code_task",
    agent: "claude",
    model: "model-b",
    params: { repo: "example/recipes", instruction: "Show servings", mode: "review", pr_number: null, branch: null, ...params },
    ...over,
  });

const sent = () => {
  const [path, init] = vi.mocked(apiFetch).mock.calls[0] as [string, RequestInit];
  return { path, method: init.method, body: JSON.parse(init.body as string) };
};

beforeEach(() => {
  vi.mocked(apiFetch).mockReset();
  vi.mocked(apiFetch).mockResolvedValue({ id: "j-2" });
});

describe("runAgain", () => {
  it.each(["failed", "timed_out"] as const)("starts a %s research job again with the same question and settings", async (status) => {
    await expect(runAgain(research({}, { status }))!()).resolves.toEqual({ id: "j-2" });
    expect(apiFetch).toHaveBeenCalledTimes(1);
    expect(sent()).toEqual({
      path: "/jobs/research",
      method: "POST",
      body: { question: "Which note tool syncs offline?", depth: "deep", save_to_kb: true, model: "model-a" },
    });
  });

  it("starts a code review again with the same repo, task, agent and model", async () => {
    await runAgain(codeTask({ mode: "review" }))!();
    expect(sent()).toEqual({
      path: "/jobs/code-task",
      method: "POST",
      body: { repo: "example/recipes", instruction: "Show servings", mode: "review", agent: "claude", model: "model-b" },
    });
  });

  it.each(["queued", "needs_approval", "needs_input", "running", "succeeded", "cancelled", "paused"] as const)("offers nothing for a %s job", (status) => {
    expect(runAgain(research({}, { status }))).toBeNull();
    expect(runAgain(codeTask({}, { status }))).toBeNull();
  });

  it.each<[string, JobDetail]>([
    ["a dispatch plan", job({ kind: "dispatch", params: { plan: { tasks: [] }, repo: "example/recipes" } })],
    ["a second opinion, whose subject is not kept", job({ kind: "second_opinion", params: { timeout_s: 900 } })],
    ["a research follow-up", research({}, { parent_id: "j-0" })],
    ["a code task follow-up", codeTask({}, { parent_id: "j-0" })],
    ["research asked with context from a chat", research({}, { prompt: "Research this.\nContext from the conversation: the flat one\n" })],
    ["a code task asked with context from a chat", codeTask({}, { prompt: "Change it.\nContext from the conversation: the flat one\n" })],
    ["research with no question kept", research({ question: "" })],
    ["research with no depth kept", research({ depth: undefined })],
    ["a code task on a pull request", codeTask({ mode: "review", pr_number: 4 })],
    ["a code task on a branch", codeTask({ branch: "feature/servings" })],
    ["a change, whose card would stay on the failed job", codeTask({ mode: "change" })],
    ["a code task that keeps its files and opens nothing", codeTask({ result_only: true })],
    ["a code task with no repo", codeTask({ repo: undefined })],
    ["a code task with no instruction", codeTask({ instruction: " " })],
    ["a code task with no mode", codeTask({ mode: undefined })],
  ])("offers nothing for %s", (_name, failed) => {
    expect(runAgain(failed)).toBeNull();
  });

  it("does not call the API until it is asked to", () => {
    runAgain(research());
    expect(apiFetch).not.toHaveBeenCalled();
  });
});
