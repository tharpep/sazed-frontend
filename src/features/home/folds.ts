import { useCallback, useState } from "react";

export const FOLD_IDS = ["needs", "running", "ready", "done", "projects", "shipped", "elsewhere"] as const;
export type FoldId = (typeof FOLD_IDS)[number];
export type Folds = Record<FoldId, boolean>;

export const FOLDS_KEY = "sazed-home-folds";

// Summary first: only what waits on Pryce or is moving right now starts open.
export const DEFAULT_FOLDS: Folds = {
  needs: true,
  running: true,
  ready: false,
  done: false,
  projects: false,
  shipped: false,
  elsewhere: false,
};

type Store = Pick<Storage, "getItem" | "setItem">;

// Reading `localStorage` itself throws where site data is blocked, so the lookup is guarded too.
function browserStorage(): Store | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

/** Each fold's stored state, falling back to its default for anything missing or malformed. */
export function loadFolds(storage: Store | null = browserStorage()): Folds {
  let stored: unknown = null;
  try {
    stored = JSON.parse(storage?.getItem(FOLDS_KEY) ?? "null");
  } catch {
    stored = null;
  }
  const map = stored && typeof stored === "object" ? (stored as Record<string, unknown>) : {};
  return Object.fromEntries(
    FOLD_IDS.map((id) => [id, typeof map[id] === "boolean" ? map[id] : DEFAULT_FOLDS[id]])
  ) as Folds;
}

export function saveFolds(folds: Folds, storage: Store | null = browserStorage()): void {
  try {
    storage?.setItem(FOLDS_KEY, JSON.stringify(folds));
  } catch {
    // A full or blocked store only costs remembering; the folds still work for this visit.
  }
}

export interface FoldState {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

/** Home's folds, remembered per device; `setAll` backs Collapse all and Expand all. */
export function useHomeFolds() {
  const [folds, setFolds] = useState<Folds>(() => loadFolds());
  const update = useCallback((change: (prev: Folds) => Folds) => {
    setFolds((prev) => {
      const next = change(prev);
      saveFolds(next);
      return next;
    });
  }, []);
  const fold = (id: FoldId): FoldState => ({
    open: folds[id],
    onOpenChange: (open) => update((prev) => ({ ...prev, [id]: open })),
  });
  const setAll = (ids: readonly FoldId[], open: boolean) =>
    update((prev) => ({ ...prev, ...Object.fromEntries(ids.map((id) => [id, open])) }));
  return { folds, fold, setAll };
}
