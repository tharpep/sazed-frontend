import { type Approval, type Released } from "@/api/approvals";
import { ApiError } from "@/api/client";

import { ago } from "./summary";

export type HeldApproval = Approval & { kind: "held_action" };

export type ArgsView =
  | { kind: "entries"; entries: [string, string][] }
  | { kind: "note"; text: string }
  | { kind: "raw"; text: string };

const ACTORS: Record<string, string> = { chat: "Chat", think: "Think mode", automation: "An automation" };
const RELEASED_LINE_MAX = 120;
const UNKNOWN_TOOL = "unknown tool";
const REOPENED = / It is waiting for an answer again\.$/;

/** The held actions among pending approvals, oldest first. */
export function heldRows(rows: Approval[]): HeldApproval[] {
  return rows
    .filter((row): row is HeldApproval => row.kind === "held_action")
    .sort((a, b) => Date.parse(a.created_at) - Date.parse(b.created_at));
}

export function canApprove(row: HeldApproval): boolean {
  return typeof row.tool === "string";
}

export function toolName(row: HeldApproval): string {
  return typeof row.tool === "string" ? row.tool : UNKNOWN_TOOL;
}

/** What will run: name and text pairs for an object (a string stays as typed), else a note or raw JSON. */
export function argsView(args: unknown): ArgsView {
  if (args === null || args === undefined) return { kind: "note", text: "Arguments not recorded" };
  if (typeof args === "object" && !Array.isArray(args)) {
    const entries = Object.entries(args).map(
      ([key, value]): [string, string] => [key, typeof value === "string" ? value : JSON.stringify(value, null, 2)]
    );
    return entries.length ? { kind: "entries", entries } : { kind: "note", text: "No arguments" };
  }
  return { kind: "raw", text: JSON.stringify(args, null, 2) };
}

export function actorLabel(actor: string | null | undefined): string {
  if (!actor) return "Sazed";
  return ACTORS[actor] ?? actor;
}

export function heldAgo(row: HeldApproval, now = new Date()): string {
  return `${ago(row.created_at, now)} ago`;
}

export function whoWhen(row: HeldApproval, now = new Date()): string {
  const base = `${actorLabel(row.actor)} · ${heldAgo(row, now)}`;
  return canApprove(row) ? base : `${base} · ${UNKNOWN_TOOL}`;
}

/** The note shown after Approve. Sazed's release status is success, error or held; only success ran cleanly. */
export function releaseOutcome(released: Released | null | undefined): { text: string; problem: boolean } {
  if (!released) return { text: "Approved.", problem: false };
  const first = (released.content ?? "").trim().split("\n")[0];
  const line = first.length > RELEASED_LINE_MAX ? `${first.slice(0, RELEASED_LINE_MAX)}…` : first;
  if (released.status === "success") return { text: line ? `Approved. ${line}` : "Approved.", problem: false };
  const lead = `Approved, but it ran with a problem (${released.status}).`;
  return { text: line ? `${lead} ${line}` : lead, problem: true };
}

function detailOf(message: string): string {
  try {
    const parsed = JSON.parse(message) as { detail?: unknown };
    if (typeof parsed.detail === "string") return parsed.detail;
  } catch {
    /* plain text body */
  }
  return message;
}

/** A 409 is either a row already decided, expired or unknown, or a release that did not run and left the row waiting. */
export function conflictKind(err: unknown): "handled" | "reopened" | null {
  if (!(err instanceof ApiError) || err.status !== 409) return null;
  return REOPENED.test(detailOf(err.message)) ? "reopened" : "handled";
}

export interface Notice {
  id: number;
  text: string;
  warn: boolean;
}

/** A warning stays and stacks; a neutral note replaces only the neutral note before it. */
export function addNotice(notices: Notice[], next: Notice): Notice[] {
  return next.warn ? [...notices, next] : [...notices.filter((n) => n.warn), next];
}

export function removeNotice(notices: Notice[], id: number): Notice[] {
  return notices.filter((n) => n.id !== id);
}

/** "in 3d", or "expired" once the time has passed; empty when the row never expires. */
export function expiresIn(iso: string | null, now = new Date()): string {
  if (!iso) return "";
  if (Date.parse(iso) <= now.getTime()) return "expired";
  const mins = Math.round((Date.parse(iso) - now.getTime()) / 60_000);
  if (mins < 60) return `in ${mins}m`;
  const hours = Math.round(mins / 60);
  return hours < 48 ? `in ${hours}h` : `in ${Math.round(hours / 24)}d`;
}

/** The ids that now sit where a different row, or none, sat before. */
export function movedIds(prev: string[], next: string[]): string[] {
  return next.filter((id, i) => prev[i] !== id);
}

export function failureChangedId(ids: string[], before: Record<string, string>, after: Record<string, string>): string | null {
  return ids.find((id) => (before[id] ?? "") !== (after[id] ?? "")) ?? null;
}

export function shiftedByFailure(ids: string[], before: Record<string, string>, after: Record<string, string>): string[] {
  const top = failureChangedId(ids, before, after);
  return top === null ? [] : ids.slice(ids.indexOf(top) + 1);
}
