import type { WorkstreamStatus } from "@/api/projects";

export const STATUS_LABEL: Record<WorkstreamStatus, string> = {
  done: "done",
  in_flight: "in flight",
  needs_me: "needs you",
  next: "next",
  blocked: "blocked",
  planned: "planned",
  dropped: "dropped",
};

export const STATUS_TEXT: Record<WorkstreamStatus, string> = {
  done: "text-ok",
  in_flight: "text-primary",
  needs_me: "text-warn",
  next: "text-ink-2",
  blocked: "text-err",
  planned: "text-muted-foreground",
  dropped: "text-muted-foreground",
};
