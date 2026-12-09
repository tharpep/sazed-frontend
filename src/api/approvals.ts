import { apiFetch } from "./client";

export interface Approval {
  id: string;
  kind: string;
  title: string;
  created_at: string;
  expires_at: string | null;
  tool?: string | null;
  actor?: string | null;
  reason?: string | null;
  args?: unknown;
}

export interface Released {
  status: string;
  content: string | null;
}

export interface Approved extends Approval {
  released?: Released | null;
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
