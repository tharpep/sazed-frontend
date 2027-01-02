import { apiFetch, gatewayFetch } from "./client";

export type FactKind = "money" | "number" | "words" | "date" | "yes";
export type FactValue = string | number | boolean;

export interface Fact {
  key: string;
  label: string;
  kind: FactKind;
  unit?: string;
  one?: string;
  no?: string;
  better?: "low" | "high";
  event?: boolean;
  off?: boolean;
}

export interface Held {
  value: FactValue;
  by: "page" | "you";
}

export interface Step {
  name: string;
  out?: boolean;
}

export interface Item {
  id: string;
  text: string;
  name: string | null;
  url: string | null;
  state: "new" | "ok" | "unknown" | "gone" | null;
  line: string | null;
  picture: string | null;
  has_words: boolean;
  step: number;
  on: string | null;
  saved: string | null;
  note: string | null;
  facts: Record<string, Held>;
  looking: string[];
}

export type View = "ticks" | "cards" | "compare" | "spread" | "days";

export interface List {
  id: string;
  path: string;
  topic: string | null;
  name: string;
  captured: string | null;
  one: string;
  many: string;
  facts: Fact[];
  steps: Step[];
  view: View | null;
  away: boolean;
  set_up: boolean;
  landed: { item: string; at: string; reason: string | null } | null;
  started?: { at: string; reason: string | null; count: number } | null;
  items: Item[];
}

export interface Ask {
  note: string;
  url: string;
  name: string | null;
  picture: string | null;
  line: string | null;
  lists: string[];
  at: string;
}

export interface Reading {
  note: string;
  url: string;
  at: string;
}

export interface Lists {
  lists: List[];
  asks: Ask[];
  reading: Reading[];
}

export type Setup = Partial<Pick<List, "one" | "many" | "facts" | "steps" | "view" | "away">>;

export interface ItemChange {
  step?: number;
  on?: string | null;
  note?: string | null;
  facts?: Record<string, FactValue | null>;
}

export type Change =
  | { do: "add"; text: string }
  | ({ do: "set"; item: string } & ItemChange)
  | { do: "remove"; item: string }
  | { do: "move"; item: string; to: string }
  | { do: "clear" }
  | { do: "rename"; name: string }
  | ({ do: "setup" } & Setup)
  | { do: "back"; item?: string }
  | { do: "seen" };

const post = (body: unknown) => ({ method: "POST", body: JSON.stringify(body) });

export async function getLists(): Promise<Lists> {
  return gatewayFetch("/vault/lists") as Promise<Lists>;
}

export async function newList(name: string): Promise<List> {
  return gatewayFetch("/vault/lists", post({ name })) as Promise<List>;
}

export async function changeList(list: string, changes: Change[]): Promise<List> {
  return gatewayFetch("/vault/lists/change", post({ list, changes })) as Promise<List>;
}

export async function answerAsk(note: string, list: string | null): Promise<{ list: List | null }> {
  return gatewayFetch("/vault/lists/answer", post({ note, list })) as Promise<{ list: List | null }>;
}

export async function takeBackList(list: string): Promise<void> {
  await gatewayFetch("/vault/lists/undo", post({ list }));
}

export async function askFact(list: string, label: string): Promise<List> {
  return apiFetch(`/notes/lists/${list}/facts`, post({ label })) as Promise<List>;
}

export async function lookSoon(): Promise<void> {
  await apiFetch("/notes/lists/look", { method: "POST" });
}

export async function tryAgain(list: string, item: string): Promise<{ state: "ok" | "blocked" | "missing" | "not_allowed" }> {
  return apiFetch(`/notes/lists/${list}/items/${item}/again`, post({})) as Promise<{ state: "ok" | "blocked" | "missing" | "not_allowed" }>;
}

export async function pasteWords(list: string, item: string, text: string): Promise<void> {
  await apiFetch(`/notes/lists/${list}/items/${item}/words`, post({ text }));
}
