import { browserStorage, type Store } from "./folds";

export const LAST_LOOKED_KEY = "sazed-home-last-looked";

const DEFAULT_LOOKBACK_MS = 24 * 60 * 60 * 1000;
const EPOCH_MS = /^\d+$/;

export function readLastLookedEpochMs(storage: Store | null = browserStorage()): number | null {
  try {
    const raw = storage?.getItem(LAST_LOOKED_KEY) ?? null;
    return raw !== null && EPOCH_MS.test(raw) ? Number(raw) : null;
  } catch {
    return null;
  }
}

export function writeLastLookedEpochMs(at: number, storage: Store | null = browserStorage()): void {
  try {
    storage?.setItem(LAST_LOOKED_KEY, String(Math.trunc(at)));
  } catch {
    return;
  }
}

export function briefSinceEpochMs(nowEpochMs: number, storage: Store | null = browserStorage()): number {
  const marker = readLastLookedEpochMs(storage);
  return marker === null ? nowEpochMs - DEFAULT_LOOKBACK_MS : Math.min(marker, nowEpochMs);
}
