import type { Swap } from "@/api/home";

export const PRIORITIES = 3;

export function arrange<T extends { key: string }>(candidates: readonly T[], swaps: readonly Pick<Swap, "out_key" | "in_key">[]): T[] {
  const list = [...candidates];
  for (const { out_key, in_key } of swaps) {
    const to = list.findIndex((c) => c.key === out_key);
    const from = list.findIndex((c) => c.key === in_key);
    if (to < 0 || from < 0 || to === from) continue;
    list[to] = list[from];
    list.splice(from, 1);
  }
  const gone = new Set(swaps.map((s) => s.out_key));
  return list.filter((c) => !gone.has(c.key));
}

export function nextIn<T extends { key: string }>(candidates: readonly T[], swaps: readonly Pick<Swap, "out_key" | "in_key">[]): T | null {
  const used = new Set(swaps.flatMap((s) => [s.out_key, s.in_key]));
  return arrange(candidates, swaps).slice(PRIORITIES).find((c) => !used.has(c.key)) ?? null;
}

export function localDay(now: Date): string {
  const two = (n: number) => String(n).padStart(2, "0");
  return `${now.getFullYear()}-${two(now.getMonth() + 1)}-${two(now.getDate())}`;
}
