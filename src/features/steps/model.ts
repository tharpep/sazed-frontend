import type { TimelineStep } from "@/api/jobs";
import type { LivePlanPart } from "@/api/live";
import type { SessionStep } from "@/api/sessions";
import { fillerCategory } from "@/lib/toolMap";
import type { ToolBlock } from "@/mock/data";

export type Place = "look" | "change" | "run" | "web" | "helper" | "board" | "calendar" | "email" | "tasks" | "notes" | "memory" | "money" | "phone" | "other";
export type Mark = "done" | "now" | "failed" | "asks" | "next";

export interface Step {
  id: string;
  place: Place;
  words: string;
  on?: string;
  whole?: string;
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
  done?: boolean;
}

export type TrailState = "working" | "asks" | "still" | "stuck" | "done" | "failed";

export interface Trail {
  plan?: PlanStep[];
  steps: Step[];
  state: TrailState;
}

export interface JobStep extends TimelineStep {
  failed?: boolean;
  note?: string;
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
  other: "Other tools",
};

const PLACE_BY_TOOL: [RegExp, Place][] = [
  [/^(edit|write|multiedit|multi_replace|notebookedit|replace|create_file)/i, "change"],
  [/^(web|fetch|read_url|read_page|find_sources|search_web)/i, "web"],
  [/^(read|view|cat$|grep|glob|search|find|ls$|list)/i, "look"],
  [/^(bash|powershell|run|shell|exec)/i, "run"],
  [/^(agent|task|sendmessage)$/i, "helper"],
];
const PLACE_BY_CONNECTED_TOOL: [RegExp, Place][] = [
  [/^(find_sources|read_page|search_web)/i, "web"],
  [/^(board|work)_/i, "board"],
  [/^(kb|vault)_/i, "notes"],
  [/^tasks_/i, "tasks"],
];
const CONNECTED = /^mcp__.+?__/;
const SEARCHES = /^(grep|glob|search|find|web_?search)/i;
const ITS_OWN_LIST = /^(todowrite|task(create|update|list|get))$/i;

const fileName = (target: string) => target.split(/[\\/]/).filter(Boolean).pop() ?? target;
const page = (target: string) => target.replace(/^https?:\/\/(www\.)?/i, "").replace(/\/$/, "");
const site = (target: string) => page(target).split(/[/?#]/)[0];
const spaced = (tool: string) => tool.replace(/_/g, " ");

function told(rawTool: string, target: string): Pick<Step, "place" | "words" | "on" | "whole"> {
  const tool = rawTool.replace(CONNECTED, "");
  const places = tool === rawTool ? PLACE_BY_TOOL : PLACE_BY_CONNECTED_TOOL;
  const place = places.find(([re]) => re.test(tool))?.[1] ?? "other";
  if (ITS_OWN_LIST.test(tool)) return { place: "other", words: "Updated its to-do list" };
  if (tool === "call_mcp_tool") return { place: "other", words: `Used ${target || "a connected tool"}` };
  if (place === "other") return { place, words: ["Used", spaced(tool) || "a tool", target].filter(Boolean).join(" ") };
  if (place === "board") return { place, words: "Used the board" };
  if (place === "notes" || place === "tasks") return { place, words: ["Used", spaced(tool), target].filter(Boolean).join(" ") };
  if (SEARCHES.test(tool)) return { place, words: target ? `Looked for ${target}` : "Searched" };
  if (place === "web") return { place, words: target ? `Opened ${page(target)}` : "Opened a page", on: site(target) || undefined };
  if (place === "run") {
    const command = target === "cd" ? "" : target;
    return { place, words: command ? `Ran ${command}` : "Ran a command", on: command || undefined };
  }
  if (place === "helper") return { place, words: target ? `Sent ${target}` : "Sent a helper", on: target || undefined };
  const verb = place === "look" ? "Read" : "Changed";
  return { place, words: target ? `${verb} ${fileName(target)}` : `${verb} a file`, on: target ? fileName(target) : undefined, whole: target || undefined };
}

function aboutOf(steps: Step[]): string | undefined {
  const counts = new Map<string, number>();
  const names = new Map<string, string>();
  for (const s of steps) {
    if (!s.on) continue;
    const key = s.whole ?? s.on;
    counts.set(key, (counts.get(key) ?? 0) + 1);
    names.set(key, s.on);
  }
  const top = [...counts].sort((a, b) => b[1] - a[1])[0];
  if (!top) return undefined;
  const name = names.get(top[0]);
  return counts.size > 1 ? `${name} and ${counts.size - 1} more` : name;
}

export function fromSession(steps: SessionStep[], live: boolean): Step[] {
  const tools = steps.filter((s) => s.kind === "tool");
  return tools.map((s, i) => ({
    id: `${s.ts}:${s.seq}`,
    ...(s.tool ? told(s.tool, s.target ?? "") : { place: "other" as const, words: s.text || "Used a tool" }),
    at: s.at,
    mark: s.error ? "failed" : live && i === tools.length - 1 ? "now" : "done",
    note: (s.error && s.tool && s.text) || undefined,
  }));
}

export function fromJob(steps: JobStep[], live: boolean): Step[] {
  const seen = new Map<string, number>();
  return steps.map((s, i) => {
    const cut = s.text.indexOf(": ");
    const key = `${s.at}:${s.text}`;
    const times = seen.get(key) ?? 0;
    seen.set(key, times + 1);
    return {
      id: `${key}:${times}`,
      ...told(cut < 0 ? s.text.replace(/:$/, "") : s.text.slice(0, cut), cut < 0 ? "" : s.text.slice(cut + 2).trim()),
      at: s.at,
      mark: s.failed ? "failed" : live && i === steps.length - 1 ? "now" : "done",
      note: s.note,
    };
  });
}

export function fromRuns(trail: [string, number, number][], live: boolean): Step[] {
  const steps = trail.flatMap(([tool, count, failed], run) =>
    Array.from({ length: count }, (_, i): Step => ({ id: `${run}:${i}`, ...told(tool, ""), at: null, mark: i >= count - failed ? "failed" : "done" }))
  );
  const last = steps[steps.length - 1];
  if (live && last && last.mark !== "failed") last.mark = "now";
  return steps;
}

export function planOf(parts: LivePlanPart[] | null | undefined, steps: Step[]): PlanStep[] | undefined {
  if (!parts?.length || parts.every((p) => p.status === "completed")) return undefined;
  let before = 0;
  return parts.map((p) => {
    const done = p.status === "completed";
    if (p.status === "pending") return { title: p.title, from: null, done };
    if (p.began_at) {
      const began = Date.parse(p.began_at);
      const first = steps.findIndex((s) => s.at !== null && Date.parse(s.at) >= began);
      before = first < 0 ? steps.length : first;
    }
    return { title: p.title, from: before, done };
  });
}

export function currentPart(plan: PlanStep[]): number {
  if (plan.every((p) => p.done === undefined)) return Math.max(0, plan.filter((p) => p.from !== null).length - 1);
  let going = -1;
  plan.forEach((p, i) => {
    if (p.from !== null && !p.done) going = i;
  });
  if (going >= 0) return going;
  const next = plan.findIndex((p) => !p.done);
  return next < 0 ? plan.length - 1 : next;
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

function placeInChat(name: string): Place {
  const category = fillerCategory(name);
  return category ? CHAT_PLACE[category] : "other";
}

export function fromChat(tools: ToolBlock[], live = true): Step[] {
  return tools.map((t, i) => ({
    id: String(i),
    place: placeInChat(t.name),
    words: t.label,
    at: null,
    mark: t.status === "pending" && live ? "now" : t.status === "error" ? "failed" : "done",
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

export const BEFORE = "before";

export function blocksOf(run: Trail): Block[] {
  if (!run.plan)
    return stretches(run.steps).map((steps, i, all) => {
      const place = mainPlace(steps);
      return { id: steps[0].id, place, title: PLACE_WORD[place], about: aboutOf(steps.filter((s) => s.place === place)), steps, mark: markOf(steps, i === all.length - 1) };
    });
  const { plan, steps } = run;
  const at = plan.filter((p) => p.from !== null).length - 1;
  const ownSteps = (from: number, i: number) => {
    if (plan.slice(i + 1).some((q) => q.from === from)) return [];
    const later = plan.flatMap((q) => (q.from !== null && q.from > from ? [q.from] : []));
    return steps.slice(from, Math.min(steps.length, ...later));
  };
  const starts = plan.flatMap((p) => (p.from === null ? [] : [p.from]));
  const before = steps.slice(0, Math.min(steps.length, ...starts));
  const early: Mark = starts.length > 0 || run.state === "done" || run.state === "still" ? "done" : run.state === "asks" || run.state === "failed" ? run.state : "now";
  const first: Block[] = before.length > 0 ? [{ id: BEFORE, title: "Before the plan", steps: before, mark: early }] : [];
  const parts = plan.map((p, i): Block => {
    const own = p.from === null ? [] : ownSteps(p.from, i);
    const done = run.state === "done" || (p.done ?? i < at);
    const mark: Mark = p.from === null ? "next" : done ? "done" : run.state === "asks" ? "asks" : run.state === "failed" ? "failed" : "now";
    return { id: `p${i}`, n: i + 1, title: p.title, steps: own, mark };
  });
  return [...first, ...parts];
}

export interface Line {
  id: string;
  words: string;
  times: number;
  place: Place;
  at: string | null;
  mark: Mark;
  note?: string;
  whole?: string;
}

export function linesOf(steps: Step[]): Line[] {
  const lines: Line[] = [];
  for (const s of steps) {
    const last = lines[lines.length - 1];
    if (last && last.words === s.words && last.whole === s.whole && last.note === s.note && (last.mark === s.mark || (last.mark === "done" && s.mark === "now"))) {
      last.times += 1;
      last.at = s.at;
      last.mark = s.mark;
    } else lines.push({ id: s.id, words: s.words, times: 1, place: s.place, at: s.at, mark: s.mark, note: s.note, whole: s.whole });
  }
  return lines;
}

export const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;
