import { apiFetch } from "./client";

/** One pending approval as Sazed sends it. Only `held_action` rows carry tool, actor, reason and args. */
export interface Approval {
  id: string;
  kind: string;
  title: string;
  created_at: string;
  expires_at: string | null;
  tool?: string;
  actor?: string;
  reason?: string;
  args?: unknown;
}

export interface Released {
  status: string;
  content: string;
}

export interface Approved extends Approval {
  released?: Released;
}

export async function listPendingApprovals(): Promise<Approval[]> {
  const data = (await apiFetch("/approvals?status=pending")) as { approvals: Approval[] };
  return data.approvals;
}

export async function approveApproval(id: string): Promise<Approved> {
  return (await apiFetch(`/approvals/${encodeURIComponent(id)}/approve`, { method: "POST" })) as Approved;
}

export async function denyApproval(id: string): Promise<Approval> {
  return (await apiFetch(`/approvals/${encodeURIComponent(id)}/deny`, { method: "POST" })) as Approval;
}
