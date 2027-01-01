import type { TimelineStep } from "@/api/jobs";
import type { SessionStep } from "@/api/sessions";
import type { ToolBlock } from "@/mock/data";

export type Place = "look" | "change" | "run" | "web" | "helper" | "board" | "calendar" | "email" | "tasks" | "notes" | "memory" | "money" | "phone";
export type Mark = "done" | "now" | "failed" | "asks" | "next";

export interface Step {
  id: string;
  place: Place;
  words: string;
  on?: string;
  at: string | null;
  mark: Mark;
  note?: string;
}

export interface Block {
  id: string;
  n?: number;
  place?: Place;
  title: string;
  about?: string;
  steps: Step[];
  mark: Mark;
}

export interface PlanStep {
  title: string;
  from: number | null;
}

export interface Finish {
  why: string;
  before?: string;
  after?: string;
  check: string[];
  pr?: string;
  files?: string[];
  answer?: string;
}

export type RunState = "working" | "asks" | "still" | "stuck" | "done" | "failed";

export interface Run {
  id: string;
  kind: "session" | "job";
  title: string;
  project: string;
  state: RunState;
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

export const PLACE_WORD: Record<Place, string> = {
  look: "Read files",
  change: "Changed files",
  run: "Ran commands",
  web: "Searched the web",
  helper: "Sent helpers",
  board: "Board",
  calendar: "Calendar",
  email: "Email",
  tasks: "Tasks",
  notes: "Notes",
  memory: "Memory",
  money: "Money",
  phone: "Phone",
};

const PLACE_BY_TOOL: [RegExp, Place][] = [
  [/^(edit|write|multiedit|notebookedit|replace|create_file)/i, "change"],
  [/^(web|fetch|read_url|read_page|find_sources|search_web|call_mcp_tool)/i, "web"],
  [/^(read|view|cat|grep|glob|search|find|ls|list)/i, "look"],
  [/^(bash|powershell|run|shell|exec)/i, "run"],
  [/^(agent|task|sendmessage)/i, "helper"],
  [/^mcp__sazed/i, "board"],
];

const placeOf = (tool: string): Place => PLACE_BY_TOOL.find(([re]) => re.test(tool))?.[1] ?? "run";

const fileName = (target: string) => target.split(/[\\/]/).pop() ?? target;

const VERB: Partial<Record<Place, string>> = { look: "Read", change: "Changed", run: "Ran", helper: "Sent", web: "Opened" };

const SEARCHES = /^(grep|glob|search_web|find_sources)/i;

const thingOf = (place: Place, target: string) => (target ? (place === "look" || place === "change" ? fileName(target) : target) : undefined);

function aboutOf(steps: Step[]): string | undefined {
  const counts = new Map<string, number>();
  for (const s of steps) if (s.on) counts.set(s.on, (counts.get(s.on) ?? 0) + 1);
  const top = [...counts].sort((a, b) => b[1] - a[1])[0];
  if (!top) return undefined;
  return counts.size > 1 ? `${top[0]} and ${counts.size - 1} more` : top[0];
}

function wordsFor(tool: string, target: string): string {
  const place = placeOf(tool);
  if (SEARCHES.test(tool)) return target ? `Looked for ${target}` : "Searched";
  if (place === "web") return target ? `Opened ${target}` : "Opened a page";
  if (place === "board") return "Updated the board";
  if (!target) return place === "run" ? "Ran a command" : `${VERB[place]} a file`;
  return `${VERB[place]} ${place === "look" || place === "change" ? fileName(target) : target}`;
}

export function fromSession(steps: SessionStep[], live: boolean): Step[] {
  const tools = steps.filter((s) => s.kind === "tool");
  return tools.map((s, i) => ({
    id: String(s.seq),
    place: placeOf(s.tool ?? ""),
    words: wordsFor(s.tool ?? "", s.target ?? ""),
    on: SEARCHES.test(s.tool ?? "") ? undefined : thingOf(placeOf(s.tool ?? ""), s.target ?? ""),
    at: s.at,
    mark: s.error ? "failed" : live && i === tools.length - 1 ? "now" : "done",
  }));
}

export function fromJob(steps: TimelineStep[], live: boolean): Step[] {
  return steps.map((s, i) => {
    const cut = s.text.indexOf(": ");
    const tool = cut < 0 ? s.text : s.text.slice(0, cut);
    return {
      id: String(i),
      place: placeOf(tool),
      words: wordsFor(tool, cut < 0 ? "" : s.text.slice(cut + 2)),
      on: SEARCHES.test(tool) ? undefined : thingOf(placeOf(tool), cut < 0 ? "" : s.text.slice(cut + 2)),
      at: s.at,
      mark: live && i === steps.length - 1 ? "now" : "done",
    };
  });
}

const CHAT_PLACE: Record<ToolBlock["category"], Place> = {
  calendar: "calendar",
  email: "email",
  tasks: "tasks",
  kb: "notes",
  notify: "phone",
  memory: "memory",
  finance: "money",
};

export function fromChat(tools: ToolBlock[]): Step[] {
  return tools.map((t, i) => ({
    id: String(i),
    place: CHAT_PLACE[t.category],
    words: t.label,
    at: null,
    mark: t.status === "pending" ? "now" : t.status === "error" ? "failed" : "done",
    note: t.error,
  }));
}

const markOf = (steps: Step[], isLast: boolean): Mark => (isLast ? (steps[steps.length - 1]?.mark ?? "done") : "done");

const MOST_BLOCKS = 8;

function mainPlace(steps: Step[]): Place {
  const counts = new Map<Place, number>();
  for (const s of steps) counts.set(s.place, (counts.get(s.place) ?? 0) + 1);
  return [...counts].sort((a, b) => b[1] - a[1])[0][0];
}

function stretches(steps: Step[]): Step[][] {
  const runs: Step[][] = [];
  for (const s of steps) {
    const last = runs[runs.length - 1];
    if (last && last[0].place === s.place) last.push(s);
    else runs.push([s]);
  }
  while (runs.length > MOST_BLOCKS) {
    let at = 1;
    for (let i = 1; i < runs.length - 1; i++) if (runs[i - 1].length + runs[i].length < runs[at - 1].length + runs[at].length) at = i;
    runs.splice(at - 1, 2, [...runs[at - 1], ...runs[at]]);
  }
  const joined: Step[][] = [];
  for (const run of runs) {
    const last = joined[joined.length - 1];
    if (last && mainPlace(last) === mainPlace(run)) last.push(...run);
    else joined.push([...run]);
  }
  return joined;
}

export function blocksOf(run: Pick<Run, "plan" | "steps" | "state">): Block[] {
  if (!run.plan)
    return stretches(run.steps).map((steps, i, all) => ({ id: steps[0].id, place: mainPlace(steps), title: PLACE_WORD[mainPlace(steps)], about: aboutOf(steps.filter((s) => s.place === mainPlace(steps))), steps, mark: markOf(steps, i === all.length - 1) }));
  const { plan, steps } = run;
  const at = plan.filter((p) => p.from !== null).length - 1;
  return plan.map((p, i) => {
    const own = p.from === null ? [] : steps.slice(p.from, plan.slice(i + 1).find((q) => q.from !== null)?.from ?? undefined);
    const ended = run.state === "done";
    const mark: Mark = p.from === null ? "next" : i < at || ended ? "done" : run.state === "asks" ? "asks" : run.state === "failed" ? "failed" : "now";
    return { id: `p${i}`, n: i + 1, title: p.title, steps: own, mark };
  });
}

export function nowWords(run: Run): string {
  if (run.state === "asks") return run.asks ?? "Waits for your answer";
  if (run.state === "failed") return run.wentWrong ?? "It stopped early";
  if (run.state === "done") return run.finish?.why ?? "Finished";
  const at = run.plan?.filter((p) => p.from !== null).pop();
  return at?.title ?? run.steps[run.steps.length - 1]?.words ?? "Starting";
}

export interface Line {
  id: string;
  words: string;
  times: number;
  place: Place;
  at: string | null;
  mark: Mark;
  note?: string;
}

export function linesOf(steps: Step[]): Line[] {
  const lines: Line[] = [];
  for (const s of steps) {
    const last = lines[lines.length - 1];
    if (last && last.words === s.words && (last.mark === s.mark || (last.mark === "done" && s.mark === "now"))) {
      last.times += 1;
      last.at = s.at;
      last.mark = s.mark;
    } else lines.push({ id: s.id, words: s.words, times: 1, place: s.place, at: s.at, mark: s.mark, note: s.note });
  }
  return lines;
}

export function span(seconds: number): string {
  if (seconds < 60) return `${Math.max(0, Math.round(seconds))}s`;
  const m = Math.floor(seconds / 60);
  return m < 60 ? `${m}m` : `${Math.floor(m / 60)}h ${m % 60}m`;
}

export const between = (from: string, to: string | number) => ((typeof to === "number" ? to : Date.parse(to)) - Date.parse(from)) / 1000;
export const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;
