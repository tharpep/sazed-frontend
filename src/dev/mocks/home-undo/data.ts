import type { DigestLine, DigestOutcome } from "@/api/record";

export type UndoState = "ready" | "running" | "undone" | "held";

export type Outcome =
  | "ok"
  | "held"
  | "already"
  | "running"
  | "filing"
  | "changed"
  | "moved"
  | "taken"
  | "refused"
  | "unfinished"
  | "offline";

export const OUTCOMES: { value: Outcome; label: string }[] = [
  { value: "ok", label: "200" },
  { value: "held", label: "202" },
  { value: "changed", label: "changed" },
  { value: "moved", label: "moved" },
  { value: "taken", label: "taken" },
  { value: "already", label: "already" },
  { value: "running", label: "running" },
  { value: "filing", label: "filing" },
  { value: "refused", label: "422" },
  { value: "unfinished", label: "502" },
  { value: "offline", label: "offline" },
];

export interface MockLine extends Omit<DigestLine, "outcome"> {
  outcome: DigestOutcome | "undone";
  undoable: boolean;
  undo: UndoState;
  from?: string;
  to?: string;
}

export function asLine(line: MockLine): DigestLine {
  return { ...line, outcome: line.outcome === "undone" ? "done" : line.outcome };
}

const hoursAgo = (h: number) => new Date(Date.now() - h * 3_600_000).toISOString();

export const LINES: MockLine[] = [
  {
    id: "record:9120",
    kind: "did",
    at: hoursAgo(0.4),
    who: "Notes filer",
    tool: "vault_file_note",
    effect: "filed Thor bench numbers under Thor Pro",
    target: "notes/thor-pro/thor-bench-numbers.md",
    outcome: "done",
    detail: null,
    verdict: null,
    undoable: true,
    undo: "ready",
    from: "inbox/Thor bench numbers.md",
    to: "notes/thor-pro/thor-bench-numbers.md",
  },
  {
    id: "record:9114",
    kind: "did",
    at: hoursAgo(2.1),
    who: "Notes filer",
    tool: "vault_file_note",
    effect: "filed Gift ideas for Mom under Family",
    target: "notes/family/gift-ideas-for-mom.md",
    outcome: "done",
    detail: null,
    verdict: null,
    undoable: true,
    undo: "ready",
    from: "inbox/Gift ideas for Mom.md",
    to: "notes/family/gift-ideas-for-mom.md",
  },
  {
    id: "record:9101",
    kind: "did",
    at: hoursAgo(5),
    who: "Notes filer",
    tool: "vault_file_note",
    effect: "filed Proxmox backup retention under Homelab",
    target: "notes/homelab/proxmox-backup-retention.md",
    outcome: "undone",
    detail: null,
    verdict: null,
    undoable: true,
    undo: "undone",
    from: "inbox/Proxmox backup retention.md",
    to: "notes/homelab/proxmox-backup-retention.md",
  },
  {
    id: "record:9088",
    kind: "did",
    at: hoursAgo(9),
    who: "Notes filer",
    tool: "vault_file_note",
    effect: "filed Sourdough schedule under Cooking",
    target: "notes/cooking/sourdough-schedule.md",
    outcome: "done",
    detail: null,
    verdict: "fine",
    undoable: true,
    undo: "ready",
    from: "inbox/Sourdough schedule.md",
    to: "notes/cooking/sourdough-schedule.md",
  },
  {
    id: "record:9075",
    kind: "did",
    at: hoursAgo(14),
    who: "Morning brief",
    tool: "send_notification",
    effect: "sent the morning brief to your phone",
    target: null,
    outcome: "done",
    detail: null,
    verdict: null,
    undoable: false,
    undo: "ready",
  },
  {
    id: "record:9070",
    kind: "failed",
    at: hoursAgo(15),
    who: "Notes filer",
    tool: "vault_file_note",
    effect: null,
    target: null,
    outcome: "failed",
    detail: "the gateway timed out",
    verdict: null,
    undoable: false,
    undo: "ready",
  },
];
