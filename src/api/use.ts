import { apiFetch } from "./client";

export type Device = "phone" | "pc" | "wall";
export type Opens = Record<Device, number>;
export type Way = "share" | "key" | "typed" | "link";
export type BuzzStep = "reached" | "opened" | "wrong";

export interface Week<T> {
  now: T;
  before: T | null;
}

export interface Use {
  from: string;
  to: string;
  opens: Week<Record<string, Opens>>;
  notes: Week<Record<Way, number>> | null;
  buzzes: Week<Record<BuzzStep, number>> | null;
}

export const DISPLAY_PAGE = "display";

const TIMEOUT_MS = 15_000;

export const getUse = () => apiFetch("/use", { signal: AbortSignal.timeout(TIMEOUT_MS) }) as Promise<Use>;
export const postOpen = (page: string, device: Device) =>
  apiFetch("/use/opens", {
    method: "POST",
    body: JSON.stringify({ page, device }),
    keepalive: true,
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
