import { useSyncExternalStore } from "react";

import { errorText } from "@/api/homelab";
import { ApiError } from "@/api/client";
import { captureNote, fileNote, uploadAttachment } from "@/api/notes";
import type { Repeat } from "./links";
import { blobToBase64 } from "./images";
import { indexedDbStore, type ImageStore } from "./imageStore";

export interface PendingCapture {
  id: string;
  text: string;
  at: string;
  problem: string | null;
  images: number;
  back_on?: string;
}

interface Snapshot {
  items: PendingCapture[];
  version: number;
  /** The first save of each link just captured again, oldest first. */
  repeats: Repeat[];
}

export const QUEUE_KEY = "sazed-capture-queue";
export const MISSING_IMAGE = "an image went missing from this browser";
export const REFUSED_IMAGE = "the server refused one of its images";
const REFUSED_STATUS = new Set([400, 413, 422]);

function isPending(value: unknown): value is PendingCapture {
  const v = value as PendingCapture;
  return typeof v?.id === "string" && typeof v.text === "string" && typeof v.at === "string";
}

function load(): PendingCapture[] {
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(QUEUE_KEY) ?? "[]");
    return Array.isArray(parsed) ? parsed.filter(isPending).map((p) => ({ ...p, problem: p.problem ?? null, images: p.images ?? 0 })) : [];
  } catch {
    return [];
  }
}

let snapshot: Snapshot = { items: load(), version: 0, repeats: [] };
const listeners = new Set<() => void>();
let running: Promise<void> | null = null;
let again = false;
let store: ImageStore = indexedDbStore();
const storing = new Set<string>();

export function setImageStore(next: ImageStore) {
  store = next;
}

function publish(items: PendingCapture[]) {
  try {
    localStorage.setItem(QUEUE_KEY, JSON.stringify(items));
  } catch {
    /* storage full or blocked: the queue still holds the capture in memory */
  }
  show({ ...snapshot, items, version: snapshot.version + 1 });
}

function show(next: Snapshot) {
  snapshot = next;
  for (const listener of listeners) listener();
}

export function dismissRepeat() {
  show({ ...snapshot, repeats: snapshot.repeats.slice(1) });
}

function bump() {
  publish(snapshot.items);
}

function newId(): string {
  return crypto.randomUUID?.() ?? `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
}

function markProblem(id: string, problem: string) {
  publish(snapshot.items.map((p) => (p.id === id ? { ...p, problem } : p)));
}

function kick() {
  if (running) again = true;
  else void flushCaptures();
}

export function addCapture(text: string, images: Blob[] = [], backOn: string | null = null): PendingCapture {
  const pending: PendingCapture = {
    id: newId(),
    text,
    at: new Date().toISOString(),
    problem: null,
    images: images.length,
    ...(backOn && { back_on: backOn }),
  };
  if (images.length > 0) {
    storing.add(pending.id);
    store.put(pending.id, images).then(
      () => {
        storing.delete(pending.id);
        kick();
      },
      () => {
        storing.delete(pending.id);
        markProblem(pending.id, "the browser wouldn't keep its images");
      }
    );
  }
  publish([...snapshot.items, pending]);
  kick();
  return pending;
}

export function discardCapture(id: string) {
  const pending = snapshot.items.find((p) => p.id === id);
  publish(snapshot.items.filter((p) => p.id !== id));
  if (pending?.images) store.remove(id, pending.images).catch(() => undefined);
}

class MissingImage extends Error {}
class RefusedImage extends Error {}

/** The service hands back the stored file for a capture_id and n it already has, so a resend never duplicates. */
async function uploadImages(pending: PendingCapture): Promise<string[]> {
  const lines: string[] = [];
  for (let n = 1; n <= pending.images; n++) {
    const blob = await store.get(pending.id, n);
    if (!blob) throw new MissingImage();
    const data = await blobToBase64(blob);
    const { path } = await uploadAttachment(pending.id, n, data).catch((err: unknown) => {
      throw err instanceof ApiError && REFUSED_STATUS.has(err.status) ? new RefusedImage() : err;
    });
    lines.push(`![](/${path})`);
  }
  return lines;
}

async function sendAll() {
  for (const pending of snapshot.items) {
    if (storing.has(pending.id)) continue;
    try {
      const lines = pending.images ? await uploadImages(pending) : [];
      const content = [pending.text, lines.join("\n")].filter(Boolean).join("\n\n");
      const { path, captured, repeat, topic } = await captureNote(content, pending.id, pending.back_on);
      publish(snapshot.items.filter((p) => p.id !== pending.id));
      if (pending.images) store.remove(pending.id, pending.images).catch(() => undefined);
      if (repeat) show({ ...snapshot, repeats: [...snapshot.repeats, { path, captured, topic: topic ?? null }] });
      else fileNote(path).then(bump, () => undefined);
    } catch (err) {
      if (err instanceof MissingImage) markProblem(pending.id, MISSING_IMAGE);
      else if (err instanceof RefusedImage) markProblem(pending.id, REFUSED_IMAGE);
      else markProblem(pending.id, err instanceof TypeError ? "no connection" : errorText(err));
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
