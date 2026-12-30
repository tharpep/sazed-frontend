import { apiFetch } from "./client";

export type KindGroup = "needs" | "broke" | "date" | "never";
export type Repeats = "worse" | "daily";

export interface BuzzKind {
  id: string;
  name: string;
  group: KindGroup;
  on: boolean;
  when: string;
  muted_at: string | null;
  repeats: Repeats | null;
  at_night: boolean;
  can_mute: boolean;
}

export interface Buzz {
  id: string;
  at: string;
  title: string;
  why: string;
  kind: string;
  times: number;
  state: "waiting" | "buzzed" | "held";
  open: string | null;
  url: string | null;
  message: string;
  corrected: string | null;
  can_correct: boolean;
}

export interface Buzzes {
  quiet_until: string | null;
  waiting: Buzz[];
  buzzed: Buzz[];
  held: Buzz[];
  kinds: BuzzKind[];
}

export type KindChange = Partial<Pick<BuzzKind, "on" | "repeats" | "at_night">> & { muted?: boolean };

const send = (path: string, method: string, body?: unknown) =>
  apiFetch(`/buzzes${path}`, { method, ...(body !== undefined && { body: JSON.stringify(body) }) }) as Promise<Buzzes>;

export const getBuzzes = () => apiFetch("/buzzes") as Promise<Buzzes>;
export const correctBuzz = (id: string, state: Buzz["state"]) => send(`/${id}/correct`, "POST", { state });
export const openedBuzz = (id: string) => apiFetch(`/buzzes/${id}/opened`, { method: "POST" });
export const undoCorrection = (id: string) => send(`/${id}/correct`, "DELETE");
export const changeKind = (id: string, change: KindChange) => send(`/kinds/${id}`, "PATCH", change);
