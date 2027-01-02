import type { JobDetail } from "@/api/jobs";

import type { JobStep } from "./model";

type Fields = Record<string, unknown>;

const fields = (v: unknown): Fields => (v && typeof v === "object" && !Array.isArray(v) ? (v as Fields) : {});
const list = (v: unknown): Fields[] => (Array.isArray(v) ? v.map(fields) : []);
const text = (v: unknown) => (typeof v === "string" ? v : "");
const EVENTS_KEPT = 500;

function reason(v: string): string | undefined {
  const [first, next] = v.replace(/<\/?tool_use_error>/g, "").trim().split("\n").map((l) => l.trim()).filter(Boolean);
  return next && /^exit code \d+$/i.test(first) ? `${first}: ${next}` : first;
}

export const missesMiddle = ({ events = [], timeline = [] }: Pick<JobDetail, "events" | "timeline">) =>
  events.length >= EVENTS_KEPT && timeline.length > 0 && timeline.every((s) => Date.parse(s.at) > Date.parse(events[events.length - 1].at));

function line(tool: string, input: unknown): string {
  const values = fields(input);
  if (tool === "call_mcp_tool" && text(values.ToolName)) return `mcp__server__${text(values.ToolName)}`;
  const first = Object.values(values).find((v): v is string => typeof v === "string") ?? "";
  return first ? `${tool}: ${first.replace(/\s+/g, " ").trim()}` : tool;
}

const said = (content: unknown) => text(content) || list(content).map((b) => text(b.text)).join("\n");

export function stepsOfJob({ events = [], timeline = [] }: Pick<JobDetail, "events" | "timeline">): JobStep[] {
  const steps = new Map<string, JobStep>();
  events.forEach(({ at, event }, i) => {
    const blocks = list(fields(event.message).content);
    if (event.type === "assistant")
      blocks.forEach((b, j) => {
        if (b.type === "tool_use") steps.set(text(b.id) || `${i}:${j}`, { at, text: line(text(b.name) || "a tool", b.input) });
      });
    if (event.type === "user")
      for (const b of blocks) {
        const step = b.type === "tool_result" && b.is_error ? steps.get(text(b.tool_use_id)) : undefined;
        if (step) Object.assign(step, { failed: true, note: reason(said(b.content)) });
      }
    const update = fields(event.step_update);
    if (update.step_type !== "tool") return;
    const info = fields(update.tool_info);
    const tool = text(info.name) || text(update.tool_name);
    if (!tool) return;
    const key = `step:${String(update.step_index ?? i)}`;
    const error = info.error ?? update.error;
    const failed = update.state === "ERROR" || !!error;
    steps.set(key, {
      at: steps.get(key)?.at ?? at,
      text: line(tool, info.parameters),
      ...(failed && { failed, note: reason(text(error) || text(fields(error).message)) }),
    });
  });
  const heardTo = events.length ? Date.parse(events[events.length - 1].at) : -Infinity;
  return [...steps.values(), ...timeline.filter((s) => Date.parse(s.at) > heardTo)];
}
