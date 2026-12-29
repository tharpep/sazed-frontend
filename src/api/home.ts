import { apiFetch } from "./client";

export interface Swap {
  id: string | number;
  out_key: string;
  in_key: string;
  at: string;
}

export async function listSwaps(day: string): Promise<Swap[]> {
  const data = (await apiFetch(`/home/swaps?day=${encodeURIComponent(day)}`)) as { swaps: Swap[] };
  return data.swaps;
}

export async function addSwap(day: string, out_key: string, in_key: string): Promise<Swap> {
  return (await apiFetch("/home/swaps", { method: "POST", body: JSON.stringify({ day, out_key, in_key }) })) as Swap;
}

export async function deleteSwap(id: Swap["id"]): Promise<void> {
  await apiFetch(`/home/swaps/${encodeURIComponent(id)}`, { method: "DELETE" });
}
