import { useRef, useState, type PointerEvent } from "react";
import { useSearchParams } from "react-router-dom";
import { BookOpen, ChartLine, NotebookPen, Play, Server, SquareKanban, StickyNote, Wallet } from "lucide-react";

import { HUB_ICON } from "@/components/shell/hubMeta";
import { HUB_VIEWS, isHub, type HubId } from "@/nav/hubViews";
import { phoneSize, type PhoneSize } from "../../phoneSizes";
import { themeId, type ThemeId } from "./themes";

export interface Variant {
  id: "a" | "b" | "h";
  name: string;
  /** Where a hub's view tabs live on phones. */
  views: "top" | "bottom";
  searchInBar: boolean;
  holdMenus: boolean;
  pin: boolean;
  capture: boolean;
  gestures: string;
  desktop: string;
}

export const VARIANTS: Record<Variant["id"], Variant> = {
  a: {
    id: "a",
    name: "Bottom views",
    views: "bottom",
    searchInBar: true,
    holdMenus: false,
    pin: false,
    capture: false,
    gestures: "View tabs sit above the bar and hide while you scroll down. Search is the round button at the end of the bar.",
    desktop: "The rail and the title-row tabs stay. Only the theme and the folded Home carry over.",
  },
  b: {
    id: "b",
    name: "Thumb menus",
    views: "top",
    searchInBar: false,
    holdMenus: true,
    pin: true,
    capture: false,
    gestures: "Hold a hub tab, or tap the open one again, for its views. Hold More to pin a view to the bar.",
    desktop: "The rail and the title-row tabs stay; the pinned view joins the rail under Apps.",
  },
  h: {
    id: "h",
    name: "Hybrid",
    views: "bottom",
    searchInBar: false,
    holdMenus: false,
    pin: true,
    capture: true,
    gestures: "View tabs above the bar, Notes pinned (hold More to change it), and + to capture.",
    desktop: "The rail and the title-row tabs stay; the pinned view joins the rail and Capture sits by Search.",
  },
};

type Icon = (typeof HUB_ICON)[HubId];

export interface Pinnable {
  key: string;
  hub: HubId;
  view: string;
  label: string;
  icon: Icon;
}

export const PINNABLE: Pinnable[] = [
  { key: "library.notes", hub: "library", view: "notes", label: "Notes", icon: StickyNote },
  { key: "library.journal", hub: "library", view: "journal", label: "Journal", icon: NotebookPen },
  { key: "library.knowledge", hub: "library", view: "knowledge", label: "Knowledge", icon: BookOpen },
  { key: "agents.runs", hub: "agents", view: "runs", label: "Runs", icon: Play },
  { key: "system.homelab", hub: "system", view: "homelab", label: "Homelab", icon: Server },
  { key: "system.activity", hub: "system", view: "activity", label: "Activity", icon: ChartLine },
  { key: "work.board", hub: "work", view: "board", label: "Board", icon: SquareKanban },
  { key: "apps.finance", hub: "apps", view: "finance", label: "Finance", icon: Wallet },
];

export const DEFAULT_PIN = "library.notes";

/** The mock's URL state: theme, phone size, the pinned view and the hub it opens on. */
export function useComfortParams() {
  const [params, setParams] = useSearchParams();
  const pinKey = params.get("pin") ?? DEFAULT_PIN;
  const set = (key: string, value: string) =>
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        next.set(key, value);
        return next;
      },
      { replace: true }
    );
  return {
    bare: params.has("bare"),
    theme: themeId(params.get("theme")),
    size: phoneSize(params.get("size")) ?? ("std" as PhoneSize),
    pin: PINNABLE.find((p) => p.key === pinKey) ?? null,
    at: params.get("at"),
    params,
    setTheme: (t: ThemeId) => set("theme", t),
    setSize: (s: PhoneSize) => set("size", s),
    setPin: (key: string) => set("pin", key),
  };
}

/** Hub and per-hub view, as local state; `at` (e.g. "work.board") picks where it opens. */
export function useMockNav(at: string | null) {
  const [startHub, startView] = (at ?? "home").split(".");
  const [hub, setHub] = useState<HubId>(isHub(startHub) ? startHub : "home");
  const [views, setViews] = useState<Record<string, string>>(() => {
    const first = Object.fromEntries(HUB_VIEWS.map((h) => [h.id, h.views[0].id as string]));
    if (isHub(startHub) && startView) first[startHub] = startView;
    return first;
  });
  function go(next: HubId, view?: string) {
    setHub(next);
    if (view) setViews((v) => ({ ...v, [next]: view }));
  }
  return { hub, view: views[hub], go };
}

const HOLD_MS = 450;
const MOVE_CANCEL_PX = 10;

/** Press-and-hold: `onHold` fires after 450 ms, and the click that follows the release is swallowed. */
export function useLongPress(onHold?: () => void) {
  const timer = useRef<number | undefined>(undefined);
  const origin = useRef<{ x: number; y: number } | null>(null);
  const fired = useRef(false);
  const cancel = () => {
    window.clearTimeout(timer.current);
    origin.current = null;
  };
  if (!onHold) return { handlers: {}, swallowClick: () => false };
  return {
    handlers: {
      onPointerDown: (e: PointerEvent) => {
        fired.current = false;
        origin.current = { x: e.clientX, y: e.clientY };
        timer.current = window.setTimeout(() => {
          fired.current = true;
          onHold();
        }, HOLD_MS);
      },
      onPointerMove: (e: PointerEvent) => {
        const o = origin.current;
        if (o && Math.hypot(e.clientX - o.x, e.clientY - o.y) > MOVE_CANCEL_PX) cancel();
      },
      onPointerUp: cancel,
      onPointerCancel: cancel,
      onPointerLeave: cancel,
      onContextMenu: (e: { preventDefault: () => void }) => e.preventDefault(),
    },
    swallowClick: () => {
      const was = fired.current;
      fired.current = false;
      return was;
    },
  };
}
