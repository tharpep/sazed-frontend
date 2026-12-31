import { ApiError, apiFetch } from "./client";

export type MergeState = "open" | "draft" | "merged" | "closed";
export type ChecksState = "passing" | "failing" | "running" | "none";
export type LiveState = "waiting" | "live" | "failed" | "none";

export interface MergeView {
  card_id: string;
  repo: string;
  number: number;
  url: string | null;
  title: string;
  project: { slug: string; name: string } | null;
  part: string | null;
  waiting_since: string | null;
  state: MergeState;
  head_sha: string | null;
  changes: string[];
  try_it: string[];
  why: string | null;
  review: { verdict: string; by: string } | null;
  checks: { state: ChecksState; passed: number; total: number; failed: string[] };
  additions: number | null;
  deletions: number | null;
  warnings: string[];
  can_merge: boolean;
  blocked: string | null;
  refused: string | null;
  deploys: { by_itself: boolean | null; minutes: number | null };
  merged_at: string | null;
  live: { state: LiveState; at: string | null; url: string | null } | null;
  undo: string | null;
  undoes: { number: number; was_live: boolean } | null;
  next: { card_id: string; title: string; left: number } | null;
  left: number;
}

export type MergeFollow = Pick<MergeView, "live" | "undo">;

export type MergeRefusal =
  | { code: "changed"; view: MergeView }
  | { code: "blocked" | "refused"; reason: string; view: MergeView }
  | { code: "not_merged" }
  | { code: "unknown" };

const READ_LIMIT_MS = 20_000;
const PRESS_LIMIT_MS = 60_000;

const pathOf = (cardId: string) => `/board/${encodeURIComponent(cardId)}/merge`;

async function within(path: string, init: RequestInit, limitMs: number): Promise<unknown> {
  const stop = new AbortController();
  let limit: ReturnType<typeof setTimeout> | undefined;
  const late = new Promise<never>((_, reject) => {
    limit = setTimeout(() => {
      stop.abort();
      reject(new Error("no answer in time"));
    }, limitMs);
  });
  try {
    return await Promise.race([apiFetch(path, { ...init, signal: stop.signal }), late]);
  } finally {
    clearTimeout(limit);
  }
}

async function call(path: string, init: RequestInit, limitMs: number): Promise<MergeView> {
  const view = (await within(path, init, limitMs)) as MergeView;
  if (!view?.state || !view.card_id) throw new Error("no pull request in the answer");
  return view;
}

export const getMergeView = (cardId: string) => call(pathOf(cardId), {}, READ_LIMIT_MS);

export async function getMergeLive(cardId: string): Promise<MergeFollow> {
  const found = (await within(`${pathOf(cardId)}/live`, {}, READ_LIMIT_MS)) as MergeFollow;
  if (!found?.live?.state) throw new Error("no live state in the answer");
  return found;
}

export const mergeCard = (cardId: string, headSha: string) =>
  call(pathOf(cardId), { method: "POST", body: JSON.stringify({ head_sha: headSha }) }, PRESS_LIMIT_MS);

export const undoMerge = (cardId: string) => call(`${pathOf(cardId)}/undo`, { method: "POST" }, PRESS_LIMIT_MS);

function detailOf(err: unknown): unknown {
  if (!(err instanceof ApiError)) return null;
  try {
    return (JSON.parse(err.message) as { detail?: unknown }).detail ?? null;
  } catch {
    return null;
  }
}

export function refusalOf(err: unknown): MergeRefusal | null {
  const detail = detailOf(err) as { code?: string; reason?: unknown; view?: MergeView } | null;
  const code = detail?.code;
  if (code === "not_merged" || code === "unknown") return { code };
  const view = detail?.view;
  if (!view) return null;
  if (code === "changed") return { code, view };
  if (code === "blocked" || code === "refused") return { code, view, reason: String(detail?.reason ?? "") };
  return null;
}

export function undoRefusalOf(err: unknown): string | null {
  if (!(err instanceof ApiError) || err.status !== 409) return null;
  const detail = detailOf(err);
  if (typeof detail === "string") return detail;
  const reason = (detail as { reason?: unknown } | null)?.reason;
  return typeof reason === "string" ? reason : null;
}
