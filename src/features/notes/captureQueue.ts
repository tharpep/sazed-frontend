import { useSyncExternalStore } from "react";

import { errorText } from "@/api/homelab";
import { captureNote, fileNote } from "@/api/notes";

export interface PendingCapture {
  id: string;
  text: string;
  at: string;
  problem: string | null;
}

interface Snapshot {
  items: PendingCapture[];
  version: number;
}

export const QUEUE_KEY = "sazed-capture-queue";

function isPending(value: unknown): value is PendingCapture {
  const v = value as PendingCapture;
  return typeof v?.id === "string" && typeof v.text === "string" && typeof v.at === "string";
}

function load(): PendingCapture[] {
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(QUEUE_KEY) ?? "[]");
    return Array.isArray(parsed) ? parsed.filter(isPending).map((p) => ({ ...p, problem: p.problem ?? null })) : [];
  } catch {
    return [];
  }
}

let snapshot: Snapshot = { items: load(), version: 0 };
const listeners = new Set<() => void>();
let running: Promise<void> | null = null;
let again = false;

function publish(items: PendingCapture[]) {
  try {
    localStorage.setItem(QUEUE_KEY, JSON.stringify(items));
  } catch {
    /* storage full or blocked: the queue still holds the capture in memory */
  }
  snapshot = { items, version: snapshot.version + 1 };
  for (const listener of listeners) listener();
}

function bump() {
  publish(snapshot.items);
}

function newId(): string {
  return crypto.randomUUID?.() ?? `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
}

export function addCapture(text: string): PendingCapture {
  const pending: PendingCapture = { id: newId(), text, at: new Date().toISOString(), problem: null };
  publish([...snapshot.items, pending]);
  if (running) again = true;
  else void flushCaptures();
  return pending;
}

export function discardCapture(id: string) {
  publish(snapshot.items.filter((p) => p.id !== id));
}

async function sendAll() {
  for (const pending of snapshot.items) {
    try {
      const { path } = await captureNote(pending.text, pending.id);
      publish(snapshot.items.filter((p) => p.id !== pending.id));
      fileNote(path).then(bump, () => undefined);
    } catch (err) {
      const problem = err instanceof TypeError ? "no connection" : errorText(err);
      publish(snapshot.items.map((p) => (p.id === pending.id ? { ...p, problem } : p)));
    }
  }
}

export function flushCaptures(): Promise<void> {
  if (running) return running;
  running = (async () => {
    do {
      again = false;
      await sendAll();
    } while (again);
  })().finally(() => {
    running = null;
  });
  return running;
}

export function startCaptureQueue(): () => void {
  const onVisible = () => {
    if (document.visibilityState === "visible") void flushCaptures();
  };
  const onOnline = () => void flushCaptures();
  window.addEventListener("online", onOnline);
  document.addEventListener("visibilitychange", onVisible);
  void navigator.storage?.persist?.().catch(() => undefined);
  void flushCaptures();
  return () => {
    window.removeEventListener("online", onOnline);
    document.removeEventListener("visibilitychange", onVisible);
  };
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useCaptureQueue(): Snapshot {
  return useSyncExternalStore(subscribe, () => snapshot);
}
