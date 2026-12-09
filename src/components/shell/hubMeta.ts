import type { ComponentType } from "react";
import { Bot, House, LayoutGrid, Library, MessageSquare, NotebookPen, Server, SquareKanban } from "lucide-react";

import { HUB_VIEWS, type HubId } from "@/nav/hubViews";

type Icon = ComponentType<{ className?: string; "aria-hidden"?: boolean | "true" }>;

export interface ShellAction {
  label: string;
  onClick: () => void;
  /** The phone icon beside the label; Plus when absent. */
  icon?: Icon;
}

export const HUB_ICON: Record<HubId, Icon> = {
  home: House,
  chat: MessageSquare,
  work: SquareKanban,
  agents: Bot,
  system: Server,
  library: Library,
  apps: LayoutGrid,
};

// "MCP servers" is the only view label too long for the phone's view strip at 360px.
const SHORT_LABEL: Record<string, string> = { "agents:mcp": "MCP" };

export type BarSlotId = "home" | "chat" | "board" | "notes";

export interface PhoneBarSlot {
  id: BarSlotId;
  label: string;
  icon: Icon;
  hub: HubId;
  view?: string;
}

export const PHONE_BAR: readonly PhoneBarSlot[] = [
  { id: "home", label: "Home", icon: HUB_ICON.home, hub: "home" },
  { id: "chat", label: "Chat", icon: HUB_ICON.chat, hub: "chat" },
  { id: "board", label: "Board", icon: HUB_ICON.work, hub: "work", view: "board" },
  { id: "notes", label: "Notes", icon: NotebookPen, hub: "library", view: "notes" },
];

export const MORE_HUBS = ["apps", "agents", "system", "library"] as const satisfies readonly HubId[];

export function isNotes(hub: HubId, view: string) {
  return hub === "library" && view === "notes";
}

export function litSlot(hub: HubId, view: string): BarSlotId | "more" {
  if (isNotes(hub, view)) return "notes";
  if (hub === "home" || hub === "chat") return hub;
  return hub === "work" ? "board" : "more";
}

export function isHere(slot: { hub: HubId; view?: string }, hub: HubId, view: string): boolean {
  return slot.hub === hub && (slot.view === undefined || slot.view === view);
}

export function moreHub(hub: HubId, view: string): HubId | null {
  return litSlot(hub, view) === "more" ? hub : null;
}

export function hubDef(hub: HubId) {
  return HUB_VIEWS.find((h) => h.id === hub)!;
}

export function shortLabel(hub: HubId, view: { id: string; label: string }) {
  return SHORT_LABEL[`${hub}:${view.id}`] ?? view.label;
}

// Chat's list and conversation are one screen with a Back button, not tabs.
export function hasViewTabs(hub: HubId) {
  return hub !== "chat" && hubDef(hub).views.length > 1;
}
