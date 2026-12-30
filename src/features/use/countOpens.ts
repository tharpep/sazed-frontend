import { useEffect, useRef } from "react";

import { DISPLAY_PAGE, postOpen, type Device } from "@/api/use";
import { TWO_PANES } from "@/features/chat/chatLayout";
import type { Tier } from "@/features/display/usePresence";
import { PHONE_QUERY } from "@/hooks/useIsMobile";
import { useNavStore } from "@/store/navStore";

export const FRONT_MS = 3_000;
export const AWAY_MS = 5 * 60_000;

export interface Stay {
  page: string;
  since: number | null;
  hiddenAt: number | null;
  counted: boolean;
}

const isDue = (stay: Stay, now: number) => !stay.counted && stay.since !== null && now - stay.since >= FRONT_MS;

export function stepStay(last: Stay | null, page: string, visible: boolean, now: number) {
  const due = !!last && isDue(last, now);
  const stay: Stay =
    last?.page === page
      ? { ...last, counted: last.counted || due }
      : { page, since: null, hiddenAt: null, counted: false };
  if (visible) {
    if (stay.hiddenAt !== null && now - stay.hiddenAt >= AWAY_MS) stay.counted = false;
    stay.hiddenAt = null;
    stay.since ??= now;
  } else {
    stay.hiddenAt ??= now;
    stay.since = null;
  }
  return {
    stay,
    open: due ? last.page : null,
    wait: stay.counted || stay.since === null ? null : stay.since + FRONT_MS - now,
  };
}

export const cameNear = (from: Tier | null, to: Tier | null) => to === "near" && from !== null && from !== "near";

export function deviceHere(): Device {
  return window.matchMedia(PHONE_QUERY).matches && window.matchMedia("(pointer: coarse)").matches ? "phone" : "pc";
}

function send(page: string, device: Device) {
  if (!import.meta.env.PROD || navigator.webdriver) return;
  void postOpen(page, device).catch(() => {});
}

export function countConsoleOpens(): () => void {
  const stays = new Map<string, Stay>();
  const twoPanes = window.matchMedia(TWO_PANES);
  let timer: ReturnType<typeof setTimeout> | undefined;
  const look = () => {
    clearTimeout(timer);
    const { hub, view } = useNavStore.getState();
    const shown = hub === "chat" && twoPanes.matches ? ["chat:list", "chat:conversation"] : [`${hub}:${view[hub]}`];
    const visible = document.visibilityState === "visible";
    const now = Date.now();
    for (const [page, stay] of stays) {
      if (shown.includes(page)) continue;
      if (isDue(stay, now)) send(page, deviceHere());
      stays.delete(page);
    }
    const waits: number[] = [];
    for (const page of shown) {
      const next = stepStay(stays.get(page) ?? null, page, visible, now);
      stays.set(page, next.stay);
      if (next.open) send(next.open, deviceHere());
      if (next.wait !== null) waits.push(next.wait);
    }
    if (waits.length) timer = setTimeout(look, Math.min(...waits));
  };
  const unsubscribe = useNavStore.subscribe(look);
  document.addEventListener("visibilitychange", look);
  twoPanes.addEventListener("change", look);
  look();
  return () => {
    clearTimeout(timer);
    unsubscribe();
    document.removeEventListener("visibilitychange", look);
    twoPanes.removeEventListener("change", look);
  };
}

export function useWallOpens(tier: Tier | null, engaged = false) {
  const there = tier !== null && engaged ? "near" : tier;
  const last = useRef<Tier | null>(null);
  useEffect(() => {
    if (cameNear(last.current, there)) send(DISPLAY_PAGE, "wall");
    last.current = there;
  }, [there]);
}
