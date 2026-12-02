const LABELS: Record<string, string> = {
  needs_approval: "Waiting on approval",
  needs_input: "Waiting on an answer",
  queued: "Queued",
  running: "Running",
  paused: "Paused",
  succeeded: "Done",
  failed: "Failed",
  cancelled: "Cancelled",
  timed_out: "Timed out",
};

export function jobStatusLabel(status: string): string {
  return LABELS[status] ?? status;
}
