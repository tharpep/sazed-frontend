import type { PlanStep, Step, TrailState } from "@/features/steps/model";

export interface Finish {
  why: string;
  before?: string;
  after?: string;
  check: string[];
  pr?: string;
  files?: string[];
  answer?: string;
}

export interface Run {
  id: string;
  kind: "session" | "job";
  title: string;
  project: string;
  state: TrailState;
  startedAt: string;
  endedAt: string | null;
  asks?: string;
  choices?: string[];
  said?: string;
  computer?: string;
  pulse?: number[];
  wentWrong?: string;
  plan?: PlanStep[];
  steps: Step[];
  helpers?: number;
  finish?: Finish;
  stepsFailed?: boolean;
}

export function nowWords(run: Run): string {
  if (run.state === "asks") return run.asks ?? "Waits for your answer";
  if (run.state === "failed") return run.wentWrong ?? "It stopped early";
  if (run.state === "done") return run.finish?.why ?? "Finished";
  const at = run.plan?.filter((p) => p.from !== null).pop();
  return at?.title ?? run.steps[run.steps.length - 1]?.words ?? "Starting";
}

export function span(seconds: number): string {
  if (seconds < 60) return `${Math.max(0, Math.round(seconds))}s`;
  const m = Math.floor(seconds / 60);
  return m < 60 ? `${m}m` : `${Math.floor(m / 60)}h ${m % 60}m`;
}

export const between = (from: string, to: string | number) => ((typeof to === "number" ? to : Date.parse(to)) - Date.parse(from)) / 1000;
