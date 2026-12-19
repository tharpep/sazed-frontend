import type { BacklogItem } from "@/api/backlog";
import type { CommandSummary, DoneJob, NeedsCard, WorkingJob } from "@/api/command";
import type { ProjectCard } from "@/api/projects";
import type { Session } from "@/api/sessions";
import type { Tone } from "@/components/system/tone";

import type { Ask, Brief } from "./brief";
import { failed } from "./NeedsYou";
import { askTotal, steadySessions, stuckCount } from "./phoneBrief";
import { isWarn } from "./sessions";
import { readyCount, topReady } from "./summary";

export const SHIPPED_SHOWN = 5;
export const PLANS_SHOWN = 3;

export type SectionId = "asks" | "stuck" | "shipped" | "waiting" | "running" | "ready" | "done";

export type RowSource =
  | { kind: "ask"; ask: Ask }
  | { kind: "stuck"; card: NeedsCard }
  | { kind: "failed"; job: DoneJob }
  | { kind: "shipped"; card: ProjectCard }
  | { kind: "merge"; card: NeedsCard }
  | { kind: "plan"; card: ProjectCard }
  | { kind: "job"; job: WorkingJob }
  | { kind: "session"; session: Session }
  | { kind: "ready"; item: BacklogItem }
  | { kind: "done"; job: DoneJob };

export type RowKind = RowSource["kind"];

export interface Row {
  key: string;
  kind: RowKind;
  tone: Tone;
  state: string;
  source: RowSource;
}

export type Extra =
  | { key: string; kind: "confirmations"; count: number }
  | { key: string; kind: "moreShipped"; count: number }
  | { key: string; kind: "morePlans"; count: number }
  | { key: string; kind: "readyToStart"; count: number }
  | { key: string; kind: "moreReady"; count: number };

export interface Section {
  id: SectionId;
  title: string;
  count: number;
  rows: Row[];
  extras: Extra[];
}

export interface ListInput {
  command: CommandSummary;
  brief: Brief;
  confirmationsPending: number;
  heldPending: number;
  backlog: BacklogItem[] | null;
  shippedOpen: boolean;
  plansOpen: boolean;
}

const row = (source: RowSource, key: string, tone: Tone, state: string): Row => ({ key, kind: source.kind, tone, state, source });

export const jobKey = (job: Pick<WorkingJob, "job_id" | "plan" | "task">): string => `job:${job.job_id ?? `${job.plan}:${job.task}`}`;

function stuckRow(card: NeedsCard): Row {
  return row({ kind: "stuck", card }, `stuck:${card.id}`, "err", failed(card) ? "Failed" : "Stuck");
}

function failedRow(job: DoneJob): Row {
  return row({ kind: "failed", job }, `failed:${job.job_id}`, "err", job.status === "timed_out" ? "Timed out" : "Failed");
}

function sessionState(session: Session): string {
  if (isWarn(session.status)) return "Not heard from";
  return session.status === "idle" ? "Idle" : "Running";
}

function sessionRow(session: Session): Row {
  return row({ kind: "session", session }, `session:${session.session_id}`, "accent", sessionState(session));
}

export function buildSections({ command, brief, confirmationsPending, heldPending, backlog, shippedOpen, plansOpen }: ListInput): Section[] {
  const asks: Row[] = brief.asks.map((ask) => row({ kind: "ask", ask }, `ask:${ask.id}`, "warn", "Asks you"));
  const stuck = [...brief.stuck.map(stuckRow), ...brief.failedWithoutCard.map(failedRow)];
  const shipped = brief.shipped.map((card) => row({ kind: "shipped", card }, `shipped:${card.id}`, "ok", "Shipped"));
  const plans = brief.waiting.plansToApprove.map((card) => row({ kind: "plan", card }, `plan:${card.id}`, "neutral", "Plan to approve"));
  const plansShown = plansOpen ? plans : plans.slice(0, PLANS_SHOWN);
  const waiting = [
    ...brief.waiting.readyToMerge.map((card) => row({ kind: "merge", card }, `merge:${card.id}`, "neutral", "Ready to merge")),
    ...plansShown,
  ];
  const running = [
    ...command.working.map((job) => row({ kind: "job", job }, jobKey(job), "accent", job.status === "queued" ? "Queued" : "Running")),
    ...steadySessions(command.sessions ?? []).map(sessionRow),
  ];
  const ready = topReady(backlog ?? []).map((item) => row({ kind: "ready", item }, `ready:${item.id}`, "neutral", "Ready"));
  const listed = new Set(
    [...command.needs, ...brief.shipped, ...brief.failedWithoutCard].map((x) => x.job_id).filter(Boolean),
  );
  const done = command.done.latest
    .filter((job) => !listed.has(job.job_id))
    .map((job) => (job.status === "succeeded" ? row({ kind: "done", job }, `done:${job.job_id}`, "ok", "Done") : failedRow(job)));

  const shippedShown = shippedOpen ? shipped : shipped.slice(0, SHIPPED_SHOWN);
  const readyMore = backlog ? readyCount(backlog) - ready.length : 0;
  const extra = (kind: Extra["kind"], count: number): Extra[] => (count > 0 ? [{ key: `extra:${kind}`, kind, count }] : []);

  const sections: Section[] = [
    {
      id: "asks",
      title: "Asks you",
      count: askTotal(brief, confirmationsPending, heldPending),
      rows: asks,
      extras: extra("confirmations", confirmationsPending),
    },
    { id: "stuck", title: "Failed or stuck", count: stuckCount(brief), rows: stuck, extras: [] },
    {
      id: "shipped",
      title: "Shipped",
      count: shipped.length,
      rows: shippedShown,
      extras: extra("moreShipped", shipped.length - shippedShown.length),
    },
    {
      id: "waiting",
      title: "Waiting",
      count: brief.waitingCount,
      rows: waiting,
      extras: [...extra("morePlans", plans.length - plansShown.length), ...extra("readyToStart", brief.waiting.readyToStart)],
    },
    { id: "running", title: "Running", count: running.length, rows: running, extras: [] },
    {
      id: "ready",
      title: "Ready",
      count: backlog ? readyCount(backlog) : 0,
      rows: ready,
      extras: extra("moreReady", readyMore),
    },
    { id: "done", title: "Done", count: done.length, rows: done, extras: [] },
  ];
  return sections.filter((s) => s.rows.length > 0 || s.extras.length > 0);
}

const ATTENTION: readonly SectionId[] = ["asks", "stuck", "shipped", "waiting"];

export function nothingNew(sections: readonly Section[]): boolean {
  return !sections.some((s) => ATTENTION.includes(s.id));
}

export function rowsOf(sections: readonly Section[]): Row[] {
  return sections.flatMap((s) => s.rows);
}

export function resolveKey(sections: readonly Section[], selected: string | null): string | null {
  const rows = rowsOf(sections);
  return rows.find((r) => r.key === selected)?.key ?? rows[0]?.key ?? null;
}

export function neighbourKey(sections: readonly Section[], selected: string | null, step: 1 | -1): string | null {
  const rows = rowsOf(sections);
  const at = rows.findIndex((r) => r.key === selected);
  if (at < 0) return rows[0]?.key ?? null;
  return rows[Math.min(rows.length - 1, Math.max(0, at + step))].key;
}

export function selectedRow(sections: readonly Section[], selected: string | null): Row | null {
  const key = resolveKey(sections, selected);
  return rowsOf(sections).find((r) => r.key === key) ?? null;
}

export function desktopCounts(asks: number, running: number, ready: number | null): string {
  return [`${asks} asks you`, `${running} running`, ready === null ? null : `${ready} ready`].filter(Boolean).join(" · ");
}
