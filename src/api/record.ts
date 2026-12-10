import { apiFetch } from "./client";

export type DigestKind = "did" | "asked" | "failed";

export type DigestOutcome =
  | "done"
  | "waiting"
  | "approved"
  | "approved_failed"
  | "denied"
  | "expired"
  | "failed"
  | "refused"
  | "interrupted"
  | "error"
  | "missed";

export interface DigestLine {
  id: string;
  kind: DigestKind;
  at: string;
  who: string;
  tool: string | null;
  effect: string | null;
  target: string | null;
  outcome: DigestOutcome;
  detail: string | null;
  verdict: "fine" | null;
}

export interface Digest {
  timezone: string;
  start: string;
  end: string;
  lines: DigestLine[];
  unreviewed: number;
  omitted: number;
}

export interface FineResult {
  id: string;
  verdict: "fine";
  verdict_at: string;
  changed: boolean;
}

export async function getDigest(days: number): Promise<Digest> {
  return (await apiFetch(`/record/digest?days=${days}`)) as Digest;
}

export async function markFine(id: string): Promise<FineResult> {
  return (await apiFetch(`/record/lines/${encodeURIComponent(id)}/fine`, { method: "POST" })) as FineResult;
}
