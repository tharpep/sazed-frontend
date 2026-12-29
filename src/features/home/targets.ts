import type { NeedsCard } from "@/api/command";
import type { ProjectCard } from "@/api/projects";
import type { Session } from "@/api/sessions";
import { openCardSheet } from "@/features/backlog/CardSheet";
import { openMainConversation } from "@/features/chat/openSession";
import { requestNote } from "@/features/notes/noteRequest";

import { openDispatch, openSystem } from "./homeNav";
import type { Priority } from "./morning";
import { prLink } from "./phoneBrief";

export type Panel =
  | { kind: "priority"; key: string }
  | { kind: "waiting" }
  | { kind: "down" }
  | { kind: "missed" }
  | { kind: "dated" }
  | { kind: "back" }
  | { kind: "stale" };

export type Away =
  | { kind: "card"; card: Pick<ProjectCard, "id" | "job_id"> & { kind: string } }
  | { kind: "pull"; card: NeedsCard }
  | { kind: "dispatch"; plan: string }
  | { kind: "note"; path: string }
  | { kind: "tasks" }
  | { kind: "calendar" }
  | { kind: "homelab" }
  | { kind: "conversation" };

export type Held = { kind: "job"; id: string } | { kind: "session"; session: Session } | { kind: "newNote" };

export type Target = Panel | Away | Held;

export type Open = (target: Target) => void;

export const PLACE: Record<Priority["kind"], string> = { task: "the task", event: "the calendar", card: "the card" };

export function priorityPage(priority: Priority): Away {
  if (priority.card) return { kind: "card", card: priority.card };
  return { kind: priority.kind === "task" ? "tasks" : "calendar" };
}

const GOOGLE = { tasks: "https://tasks.google.com/", calendar: "https://calendar.google.com/" };

const newTab = (url: string) => window.open(url, "_blank", "noopener,noreferrer");

export function goAway(target: Away) {
  if (target.kind === "card") openCardSheet(target.card);
  else if (target.kind === "pull") {
    const url = prLink(target.card);
    if (url) newTab(url);
    else openCardSheet(target.card);
  } else if (target.kind === "dispatch") openDispatch(target.plan);
  else if (target.kind === "note") requestNote(target.path);
  else if (target.kind === "homelab") openSystem("homelab");
  else if (target.kind === "conversation") void openMainConversation();
  else newTab(GOOGLE[target.kind]);
}
