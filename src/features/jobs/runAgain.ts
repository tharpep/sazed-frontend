import { startCodeTask, startResearch, type JobDetail } from "@/api/jobs";

const HAS_CONTEXT = "\nContext from the conversation: ";

const words = (v: unknown) => (typeof v === "string" && v.trim() ? v : null);

export function runAgain(job: JobDetail): (() => Promise<JobDetail>) | null {
  if (job.status !== "failed" && job.status !== "timed_out") return null;
  if (job.parent_id || job.prompt.includes(HAS_CONTEXT)) return null;
  const { question, depth, save_to_kb, repo, instruction, mode, pr_number, branch, result_only } = job.params;
  const { model, agent } = job;

  if (job.kind === "research") {
    const asked = words(question);
    if (!asked || (depth !== "quick" && depth !== "deep")) return null;
    return () => startResearch(asked, depth, save_to_kb === true, model);
  }
  if (job.kind === "code_task") {
    const where = words(repo);
    const what = words(instruction);
    if (!where || !what || (mode !== "review" && mode !== "change")) return null;
    if (pr_number || branch || result_only) return null;
    return () => startCodeTask(where, what, mode, { agent, model });
  }
  return null;
}
