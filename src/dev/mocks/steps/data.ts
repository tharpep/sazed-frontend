import type { TimelineStep } from "@/api/jobs";
import type { SessionStep } from "@/api/sessions";
import { fromChat, fromJob, fromSession } from "@/features/steps/model";
import type { ToolBlock } from "@/mock/data";

import after from "./after.webp";
import before from "./before.webp";
import type { Run } from "./run";

export const NOW = Date.parse("2027-01-01T18:00:00Z");
export const SETS = ["real", "worst", "empty", "error", "loading"] as const;
export type DataSet = (typeof SETS)[number];

const ago = (seconds: number) => new Date(NOW - seconds * 1000).toISOString();

type Tool = [tool: string, target: string, times?: number, error?: boolean];

function session(tools: Tool[], endsAgo: number, every: number): SessionStep[] {
  const flat = tools.flatMap(([tool, target, times = 1, error = false]) => Array.from({ length: times }, () => ({ tool, target, error })));
  return flat.map((t, i) => {
    const seconds = endsAgo + (flat.length - 1 - i) * every;
    return { ts: (NOW - seconds * 1000) / 1000, at: ago(seconds), seq: i, kind: "tool", tool: t.tool, target: t.target, text: t.error ? "The machine did not answer" : "ok", error: t.error };
  });
}

function timeline(tools: Tool[], endsAgo: number, every: number): TimelineStep[] {
  return session(tools, endsAgo, every).map((s) => ({ at: s.at, text: s.target ? `${s.tool}: ${s.target}` : (s.tool ?? "") }));
}

const LIST_TOOLS: Tool[] = [
  ["Read", "src/features/recipes/RecipeList.tsx"],
  ["Grep", "servings", 3],
  ["Read", "src/features/recipes/api.ts"],
  ["Read", "src/features/recipes/format.ts"],
  ["Read", "src/features/recipes/RecipeList.test.tsx"],
  ["Write", "src/dev/mocks/recipes.page.tsx"],
  ["Edit", "src/dev/mocks/recipes.page.tsx", 4],
  ["Bash", "pnpm dev"],
  ["Edit", "src/features/recipes/RecipeList.tsx", 3],
  ["Edit", "src/features/recipes/format.ts"],
];
export const LIST_NEXT: Tool[] = [
  ["Edit", "src/features/recipes/RecipeCard.tsx"],
  ["Edit", "src/features/recipes/RecipeCard.tsx"],
  ["Bash", "pnpm test"],
  ["Bash", "pnpm test"],
  ["Bash", "pnpm build"],
  ["Bash", "gh pr create"],
];
export const LIST_MOVES: Record<number, number> = { 2: 3, 5: 4 };

const MAP_TOOLS: Tool[] = [
  ["Read", "src/features/homelab/HomelabList.tsx", 1],
  ["Read", "src/features/homelab/format.tsx"],
  ["Grep", "uptime", 6],
  ["Read", "src/api/homelab.ts", 4],
  ["Edit", "src/features/homelab/HomelabMap.tsx", 11],
  ["Edit", "src/features/homelab/MachineBox.tsx", 6],
  ["Bash", "pnpm test", 4],
  ["Edit", "src/features/homelab/MachineBox.tsx", 3],
  ["Bash", "pnpm test", 5],
  ["Agent", "a reviewer to check it", 2],
  ["Edit", "src/features/homelab/HomelabMap.tsx", 4],
  ["Bash", "pnpm build", 3],
  ["Bash", "gh pr create"],
];

export const listRun: Run = {
  id: "list",
  project: "Recipes",
  kind: "session",
  title: "Recipes show servings",
  state: "working",
  startedAt: ago(14 * 60),
  endedAt: null,
  helpers: 1,
  pulse: [0, 1, 3, 2, 0, 4, 6, 2, 1, 3, 2, 1],
  plan: [
    { title: "Read how the list works", from: 0 },
    { title: "Draw it first", from: 7 },
    { title: "Build it", from: 13 },
    { title: "Run the tests", from: null },
    { title: "Open a pull request", from: null },
  ],
  steps: fromSession(session(LIST_TOOLS, 4, 46), true),
  finish: {
    why: "Every recipe now says how many people it feeds.",
    check: ["Open Recipes and look for the number of servings under each name."],
    pr: "https://github.com/example/recipes/pull/41",
  },
};

const researchRun: Run = {
  id: "research",
  project: "Questions",
  kind: "job",
  title: "Which heat pumps work below -20°C?",
  state: "working",
  pulse: [0, 0, 0, 0, 0, 0, 0, 0, 3, 5, 4, 1],
  startedAt: ago(95),
  endedAt: null,
  steps: fromJob(
    timeline([["read_file", "instructions.md", 2], ["search_web", "“cold climate heat pump tests”"], ["search_web", "“heat pump output at -25°C”"], ["find_sources", "papers", 3], ["read_page", "nrel.gov", 4], ["read_page", "neep.org", 2]], 3, 6),
    true
  ),
};

const askingRun: Run = {
  id: "asking",
  project: "Photo archive",
  kind: "job",
  title: "Move the photo backups",
  state: "asks",
  startedAt: ago(38 * 60),
  endedAt: null,
  asks: "The new disk holds 410 GB and the photos are 460 GB. Leave out videos from before 2019?",
  choices: ["Leave them out", "Keep them"],
  steps: fromJob(timeline([["run", "du"], ["run", "df", 2], ["read_file", "backup/plan.md"], ["read_file", "backup/disks.md"], ["run", "du", 3]], 6 * 60, 30), false),
};

export const mapRun: Run = {
  id: "map",
  project: "Recipes",
  kind: "session",
  title: "Homelab as a map",
  state: "done",
  startedAt: ago(74 * 60),
  endedAt: ago(22 * 60),
  steps: fromSession(session(MAP_TOOLS, 22 * 60, 62), false),
  finish: {
    why: "You can now see what runs where, so a service that is down shows which box it lives in.",
    before,
    after,
    check: ["Open System, then Homelab.", "Press a box and check its services are the ones you expect."],
    pr: "https://github.com/example/console/pull/12",
  },
};

const failedRun: Run = {
  id: "failed",
  project: "Questions",
  kind: "job",
  title: "Papers on repository instruction files",
  state: "failed",
  startedAt: ago(3 * 3600),
  endedAt: ago(3 * 3600 - 41),
  wentWrong: "It used all 30 of its steps before it wrote an answer.",
  steps: fromJob(timeline([["read_file", "instructions.md", 3], ["search_web", "“AGENTS.md” coding agents", 2], ["search_web", "“CLAUDE.md” paper", 3], ["find_sources", "papers", 9], ["read_page", "arxiv.org", 13]], 3 * 3600 - 41, 1.3), false),
};

const answerRun: Run = {
  id: "answer",
  project: "Questions",
  kind: "job",
  title: "Is the library open on Sunday?",
  state: "done",
  startedAt: ago(4 * 3600),
  endedAt: ago(4 * 3600 - 24),
  steps: fromJob(timeline([["search_web", "“city library Sunday hours”"], ["read_page", "citylibrary.example", 2]], 4 * 3600 - 24, 8), false),
  finish: { why: "Yes, from noon to 5, but not on the first Sunday of the month.", check: [] },
};

const LONG = "Move every scheduled script that still runs on the old machine, including the ones nobody has looked at since the spring, over to the new one";

const hugeRun: Run = {
  id: "huge",
  project: "Everything that still runs on the old machine",
  kind: "session",
  title: LONG,
  state: "working",
  startedAt: ago(9 * 3600 + 720),
  endedAt: null,
  helpers: 6,
  pulse: [2, 3, 1, 4, 2, 5, 3, 1, 2, 4, 3, 2],
  steps: fromSession(
    session(
      [["Read", "scripts/nightly/very-long-script-name-that-nobody-shortened-when-they-could-have.py", 84], ["Bash", "ssh", 61], ["Edit", "deploy/units.yaml", 97, false], ["Bash", "systemctl status", 40, true], ["Edit", "deploy/units.yaml", 130], ["Bash", "pytest", 88], ["Agent", "a helper to compare the two machines", 9], ["Read", "logs/nightly.log", 71], ["Edit", "scripts/nightly/very-long-script-name-that-nobody-shortened-when-they-could-have.py", 32]],
      5,
      54
    ),
    true
  ),
};

const stuckRun: Run = {
  ...askingRun,
  id: "stuck",
  kind: "session",
  choices: undefined,
  title: "Sort the scanned letters",
  state: "stuck",
  asks: undefined,
  startedAt: ago(5 * 3600),
  steps: fromSession(session([["Read", "letters/index.csv", 9], ["Bash", "ocrmypdf", 31]], 3 * 3600, 20), false),
  plan: undefined,
};

const longPlanRun: Run = {
  ...listRun,
  id: "longplan",
  title: "Twelve step tidy of the recipe importer",
  plan: Array.from({ length: 12 }, (_, i) => ({ title: i === 7 ? "Check that the importer still understands every old format people have saved" : `Tidy part ${i + 1}`, from: i < 8 ? i * 2 : null })),
};

const longAsk: Run = {
  ...askingRun,
  id: "longask",
  kind: "session",
  computer: "Desktop PC",
  choices: undefined,
  title: "Rename the folders",
  asks: "I found 214 folders with two possible names. The dates in the photos disagree with the dates in the folder names for 61 of them, and 12 have no date at all. Should the photo's own date win, should the folder's name win, or should I leave those 73 alone and list them for you?",
};

const failures: Run[] = ["Renew the certificate", "Copy the recipes to the new site"].map((title, i) => ({
  ...failedRun,
  id: `failed${i}`,
  title,
  wentWrong: i ? "The new site refused the sign-in." : "It ran out of time after 30 minutes.",
}));

const noStory: Run = { ...mapRun, id: "nostory", title: "Small tidy of the importer", finish: undefined };

export interface Work {
  running: Run[];
  recent: Run[];
}

export function workFor(set: DataSet): Work | null {
  if (set === "loading") return null;
  if (set === "empty") return { running: [], recent: [] };
  if (set === "worst") return { running: [longAsk, askingRun, stuckRun, hugeRun, longPlanRun, researchRun], recent: [...failures, noStory, mapRun, failedRun, answerRun] };
  if (set === "error") return { running: [askingRun, { ...listRun, steps: [], stepsFailed: true }], recent: [mapRun] };
  return { running: [askingRun, listRun, researchRun], recent: [mapRun, failedRun, answerRun] };
}

export const makeStep = (tool: Tool, seq: number, at: number) =>
  fromSession([{ ts: at / 1000, at: new Date(at).toISOString(), seq, kind: "tool", tool: tool[0], target: tool[1], text: "ok", error: false }], true)[0];

const NAME: Record<ToolBlock["category"], string> = {
  calendar: "get_events",
  email: "search_emails",
  tasks: "get_tasks",
  kb: "search_knowledge_base",
  notify: "send_notification",
  memory: "memory_update",
  finance: "get_upcoming_bills",
};

const tool = (category: ToolBlock["category"], label: string, status: ToolBlock["status"] = "success", error?: string): ToolBlock => ({
  type: "tool",
  name: NAME[category],
  category,
  label,
  done: status !== "pending",
  status,
  error,
});

export interface Turn {
  ask: string;
  steps: ReturnType<typeof fromChat>;
  answer: string | null;
  seconds: number | null;
}

const TODAY = [tool("calendar", "Looked at tomorrow's events"), tool("tasks", "Listed open tasks"), tool("kb", "Looked for notes on “dentist”")];

export const CHAT_PLAY = TODAY;

export function turnsFor(set: DataSet): Turn[] {
  if (set === "empty") return [{ ask: "Thanks!", steps: [], answer: "Any time.", seconds: null }];
  if (set === "loading") return [{ ask: "What does tomorrow look like?", steps: fromChat([TODAY[0], tool("tasks", "Listing open tasks", "pending")]), answer: null, seconds: null }];
  if (set === "error")
    return [
      {
        ask: "Did the plumber write back?",
        steps: fromChat([tool("calendar", "Looked at this week's events"), tool("email", "Searched your email for “plumber”", "error", "Google asked to sign in again.")]),
        answer: "I couldn't read your email, so I don't know yet. Your calendar has the plumber down for Thursday at 9.",
        seconds: 6,
      },
    ];
  if (set === "worst")
    return [
      {
        ask: "Plan my week around the move, and check everything I might have forgotten",
        steps: fromChat([
          ...Array.from({ length: 9 }, (_, i) => tool("calendar", `Looked at ${["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday", "next Monday", "next Tuesday"][i]}`)),
          ...Array.from({ length: 14 }, (_, i) => tool("email", `Opened message ${i + 1} about the move`, i === 6 ? "error" : "success", i === 6 ? "That message was deleted." : undefined)),
          ...Array.from({ length: 6 }, () => tool("tasks", "Added a task")),
          ...Array.from({ length: 4 }, () => tool("kb", "Looked for notes on “moving”")),
          tool("finance", "Checked upcoming bills"),
          tool("memory", "Remembered the moving date"),
        ]),
        answer: "The move is Saturday. Three things looked forgotten: the parking permit, the internet switch, and returning the keys by Monday noon. I added all three as tasks.",
        seconds: 71,
      },
    ];
  return [
    {
      ask: "What does tomorrow look like?",
      steps: fromChat(TODAY),
      answer: "Quiet. You have the dentist at 10:30 and nothing after it. Two tasks are due: **return the library books** and **send the form**. Your notes say to bring the insurance card.",
      seconds: 4,
    },
    { ask: "Add picking up bread", steps: fromChat([tool("tasks", "Added “Pick up bread”")]), answer: "Added for tomorrow.", seconds: 1 },
  ];
}
