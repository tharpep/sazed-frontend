import { type Approval, type Released } from "@/api/approvals";
import { ApiError } from "@/api/client";

import { ago } from "./summary";

export type HeldApproval = Approval & { kind: "held_action"; tool: string };

const ACTORS: Record<string, string> = { chat: "Chat", think: "Think mode", automation: "An automation" };
const RELEASED_LINE_MAX = 120;

function isHeld(row: Approval): row is HeldApproval {
  return row.kind === "held_action" && typeof row.tool === "string";
}

/** The held actions among pending approvals, oldest first. */
export function heldRows(rows: Approval[]): HeldApproval[] {
  return rows.filter(isHeld).sort((a, b) => Date.parse(a.created_at) - Date.parse(b.created_at));
}

/** What will run, as name and text pairs: a string stays as typed, anything else is pretty-printed JSON. */
export function argEntries(args: unknown): [string, string][] {
  if (typeof args !== "object" || args === null || Array.isArray(args)) return [];
  return Object.entries(args).map(([key, value]) => [
    key,
    typeof value === "string" ? value : JSON.stringify(value, null, 2),
  ]);
}

export function actorLabel(actor: string | undefined): string {
  if (!actor) return "Sazed";
  return ACTORS[actor] ?? actor;
}

/** The line shown after Approve: the release status and the first line of what came back. */
export function releasedLine(released: Released | undefined): string {
  if (!released) return "Approved.";
  const first = released.content.trim().split("\n")[0];
  const text = first.length > RELEASED_LINE_MAX ? `${first.slice(0, RELEASED_LINE_MAX)}…` : first;
  return text ? `Approved. ${released.status}: ${text}` : `Approved. ${released.status}`;
}

/** Sazed answers 409 to a row that was decided, expired or unknown. */
export function isAlreadyHandled(err: unknown): boolean {
  return err instanceof ApiError && err.status === 409;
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

export function heldAgo(row: HeldApproval, now = new Date()): string {
  return `${ago(row.created_at, now)} ago`;
}
