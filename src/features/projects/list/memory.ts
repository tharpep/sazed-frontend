import type { ListGroup } from "./model";

const KEY = "sazed-projects-list";

export type Folds = Partial<Record<ListGroup, boolean>>;

interface Memory {
  folds?: Folds;
  place?: { top: number; retaps: number } | null;
}

export function readMemory(): Memory {
  try {
    return (JSON.parse(sessionStorage.getItem(KEY) ?? "null") as Memory | null) ?? {};
  } catch {
    return {};
  }
}

export function remember(change: Memory) {
  try {
    sessionStorage.setItem(KEY, JSON.stringify({ ...readMemory(), ...change }));
  } catch {
    return;
  }
}
