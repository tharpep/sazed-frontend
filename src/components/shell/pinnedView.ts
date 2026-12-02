import { BookOpen, ChartLine, NotebookPen, Play, Server, SquareKanban, StickyNote, Wallet } from "lucide-react";

import type { HubId } from "@/nav/hubViews";
import type { HUB_ICON } from "./hubMeta";

export interface Pinnable {
  key: string;
  hub: HubId;
  view: string;
  label: string;
  icon: (typeof HUB_ICON)[HubId];
}

// Labels stay one word: the pinned slot is 53px wide on a 320px phone, and the bar truncates
// anything longer.
export const PINNABLE: readonly Pinnable[] = [
  { key: "library.notes", hub: "library", view: "notes", label: "Notes", icon: StickyNote },
  { key: "library.journal", hub: "library", view: "journal", label: "Journal", icon: NotebookPen },
  { key: "library.knowledge", hub: "library", view: "knowledge", label: "Knowledge", icon: BookOpen },
  { key: "agents.runs", hub: "agents", view: "runs", label: "Runs", icon: Play },
  { key: "system.homelab", hub: "system", view: "homelab", label: "Homelab", icon: Server },
  { key: "system.activity", hub: "system", view: "activity", label: "Activity", icon: ChartLine },
  { key: "work.board", hub: "work", view: "board", label: "Board", icon: SquareKanban },
  { key: "apps.finance", hub: "apps", view: "finance", label: "Finance", icon: Wallet },
];

export const PIN_KEY = "sazed-pinned-view";
export const NO_PIN = "none";
const DEFAULT_PIN = PINNABLE[0];

/** The stored value as a pin: nothing stored, or a key that no longer exists, means Notes. */
export function resolvePin(stored: string | null): Pinnable | null {
  if (stored === NO_PIN) return null;
  return PINNABLE.find((p) => p.key === stored) ?? DEFAULT_PIN;
}

export function loadPin(): Pinnable | null {
  try {
    return resolvePin(localStorage.getItem(PIN_KEY));
  } catch {
    return DEFAULT_PIN;
  }
}

export function savePin(key: string) {
  try {
    localStorage.setItem(PIN_KEY, key);
  } catch {
    return;
  }
}

/** Which nav entry lights up: the pinned one while its view is open, so its hub stays dark. */
export function currentSlot(hub: HubId, view: string, pin: Pinnable | null): HubId | "pinned" {
  return pin && pin.hub === hub && pin.view === view ? "pinned" : hub;
}
