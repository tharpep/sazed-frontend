// Made-up data only: this repo is public, so no live job titles, prompts, steps or service names.
const CONSOLE = "https://sazed.tail77c590.ts.net";
const LONG = "An extremely long label that keeps going and never stops ".repeat(6).trim();
const open = (id: string) => `${CONSOLE}/?open=job:${id}`;

export const infoReal = {
  title: "Books this year",
  subtitle: "24 on the list across 5 shelves",
  stats: [
    { label: "read", value: "9", value_num: 9, max: 24, tone: "ok" },
    { label: "reading", value: "4", value_num: 4, max: 24 },
    { label: "dropped", value: "2", value_num: 2, max: 24, tone: "attention" },
    { label: "wishlist", value: "31" },
  ],
  rows: [
    { label: "A field guide to clouds", value: "212 of 300 pages", tone: "ok" },
    { label: "A history of salt", value: "40 of 480 pages", tone: "ok" },
    { label: "A very slow novel", value: "stalled 3 weeks", tone: "attention" },
  ],
  note: "Shelves update when a book is marked read.",
};

export const infoEmpty = { title: "Nothing to show" };

export const infoLong = {
  title: LONG,
  subtitle: LONG,
  stats: [
    { label: LONG, value: "1,234,567,890,123", value_num: 5, max: 10, tone: "problem" },
    { label: "short", value: "12345678901234567890", value_num: 99, max: 10 },
  ],
  rows: [
    { label: LONG, value: LONG, tone: "problem" },
    { label: "short label", value: LONG },
    { label: LONG, value: "short" },
  ],
  note: LONG,
};

export const infoOversized = {
  title: "Every slot filled",
  subtitle: "Four stats and six rows, the most the card takes",
  stats: Array.from({ length: 4 }, (_, i) => ({ label: `stat ${i + 1}`, value: `${(i + 1) * 250}`, value_num: (i + 1) * 250, max: 1000, tone: (["ok", "normal", "attention", "problem"] as const)[i] })),
  rows: Array.from({ length: 6 }, (_, i) => ({ label: `Row ${i + 1} with a medium label`, value: `${i * 17} of 100`, tone: i === 5 ? "problem" : "normal" })),
  note: "Past four stats or six rows the props fail and the fallback card draws.",
};

const RUNNING_ID = "0b6f3c1e-1d2a-4c55-9e10-6a7b8c9d0e11";
const WAITING_ID = "1c7a4d2f-2e3b-4d66-8f21-7b8c9d0e1f22";
const DONE_ID = "2d8b5e30-3f4c-4e77-9032-8c9d0e1f2a33";
const FAILED_ID = "3e9c6f41-405d-4f88-a143-9d0e1f2a3b44";

export const jobRunning = {
  job_id: RUNNING_ID,
  status: "running",
  kind: "code_task",
  title: "Add a dark mode toggle to the example app's settings page",
  recent_steps: ["Read: src/settings/page.tsx", "Edit: src/settings/page.tsx", "Bash: pnpm test settings -q"],
  pr_url: "https://github.com/example/example-app/pull/43",
  open_url: open(RUNNING_ID),
  elapsed_s: 2940,
};

export const jobWaiting = {
  job_id: WAITING_ID,
  status: "needs_input",
  kind: "code_task",
  title: "Move the example app's date helpers into one module",
  question: "Keep the old helper names as aliases for one release, or rename every caller now?",
  recent_steps: ["Grep: formatDate", "Read: src/lib/dates.ts"],
  pr_url: "https://github.com/example/example-app/pull/44",
  ci_state: "success",
  open_url: open(WAITING_ID),
  elapsed_s: 2940,
  tools: 14,
};

export const jobSucceeded = {
  job_id: DONE_ID,
  status: "succeeded",
  kind: "code_task",
  title: "Fix the example app's flaky upload test",
  recent_steps: ["Bash: pnpm test upload -q"],
  pr_url: "https://github.com/example/example-app/pull/45",
  ci_state: "success",
  open_url: open(DONE_ID),
  tools: 31,
};

export const jobFailed = {
  job_id: FAILED_ID,
  status: "failed",
  kind: "research",
  title: "Compare three static site generators",
  error: "The worker could not reach the search provider: connection timed out after 30 s.",
  open_url: open(FAILED_ID),
  tools: 0,
};

export const jobLong = {
  job_id: WAITING_ID,
  status: "needs_input",
  kind: "a_new_kind_nobody_named_yet",
  title: LONG.repeat(2).slice(0, 300),
  question: `${"Should the importer skip rows it cannot parse, or stop at the first one and report the line? ".repeat(55)}`.slice(0, 5000),
  recent_steps: [`Bash: ${"pnpm run a-command-with-a-very-long-argument-list ".repeat(8)}`],
  pr_url: "https://github.com/example/an-example-repository-with-a-very-long-name-indeed/pull/123456",
  ci_state: "a_state_nobody_named",
  open_url: open(WAITING_ID),
  elapsed_s: 86400 * 3,
  tools: 1234,
};

export const jobOversized = {
  job_id: RUNNING_ID,
  status: "running",
  kind: "code_task",
  title: "Run every step there is",
  recent_steps: Array.from({ length: 60 }, (_, i) => `Bash: step ${i + 1}`),
  pr_url: "https://github.com/example/example-app/pull/46",
  ci_state: "fixing",
  open_url: open(RUNNING_ID),
  elapsed_s: 86400 * 99,
  tools: 12000,
};
