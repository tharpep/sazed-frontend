import { useEffect, useRef } from "react";

import { DISPLAY_PAGE, postOpen, type Device } from "@/api/use";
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

export function stepStay(last: Stay | null, page: string, visible: boolean, now: number) {
  const due = !!last && !last.counted && last.since !== null && now - last.since >= FRONT_MS;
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
  if (!import.meta.env.PROD) return;
  void postOpen(page, device).catch(() => {});
}

export function countConsoleOpens(): () => void {
  let stay: Stay | null = null;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const look = () => {
    clearTimeout(timer);
    const { hub, view } = useNavStore.getState();
    const next = stepStay(stay, `${hub}:${view[hub]}`, document.visibilityState === "visible", Date.now());
    stay = next.stay;
    if (next.open) send(next.open, deviceHere());
    if (next.wait !== null) timer = setTimeout(look, next.wait);
  };
  const unsubscribe = useNavStore.subscribe(look);
  document.addEventListener("visibilitychange", look);
  look();
  return () => {
    clearTimeout(timer);
    unsubscribe();
    document.removeEventListener("visibilitychange", look);
  };
}

export function useWallOpens(tier: Tier | null) {
  const last = useRef<Tier | null>(null);
  useEffect(() => {
    if (cameNear(last.current, tier)) send(DISPLAY_PAGE, "wall");
    last.current = tier;
  }, [tier]);
}
