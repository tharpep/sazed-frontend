import { useEffect } from "react";
import { create } from "zustand";

import { newCommentId, patchComment, postComment, type Place } from "@/api/comments";
import { getMergeView, mergeCard, refusalOf, undoMerge, undoRefusalOf, type MergeView } from "@/api/merging";
import { getProjectMap } from "@/api/projectMap";

import { flowReducer, FRESH, pollEvery, type Flow, type FlowEvent } from "./flow";
import { askWords } from "./words";

const LOOKS = 3;
const LOOK_AGAIN_MS = 3_000;
const FOLLOW_MS = 15 * 60_000;
const PART_LIMIT_MS = 5_000;

export const useFlows = create<{ flows: Record<string, Flow> }>(() => ({ flows: {} }));

const flowOf = (id: string) => useFlows.getState().flows[id] ?? FRESH;

export function send(id: string, event: FlowEvent): boolean {
  const was = flowOf(id);
  const next = flowReducer(was, event);
  if (next === was) return false;
  useFlows.setState(({ flows }) => ({ flows: { ...flows, [id]: next } }));
  return true;
}

const epochs = new Map<string, number>();
const applied = new Map<string, number>();
let reads = 0;

const outdate = (id: string) => epochs.set(id, (epochs.get(id) ?? 0) + 1);
const pause = (ms: number) => new Promise((done) => setTimeout(done, ms));

export async function readMerge(id: string) {
  const epoch = epochs.get(id);
  const turn = ++reads;
  const stale = () => epochs.get(id) !== epoch || turn < (applied.get(id) ?? 0);
  try {
    const view = await getMergeView(id);
    if (stale()) return;
    applied.set(id, turn);
    send(id, { type: "read", view, at: Date.now() });
  } catch {
    if (!stale()) send(id, { type: "readFailed" });
  }
}

async function look(id: string) {
  let found: MergeView | null = null;
  for (let i = 0; i < LOOKS && found?.state !== "merged"; i++) {
    if (i) await pause(LOOK_AGAIN_MS);
    found = await getMergeView(id).catch(() => found);
  }
  outdate(id);
  send(id, { type: "looked", view: found, at: Date.now() });
}

export async function pressMerge(id: string, head: string) {
  if (!send(id, { type: "merge", head })) return;
  outdate(id);
  try {
    const view = await mergeCard(id, head);
    outdate(id);
    send(id, { type: "merged", view, at: Date.now() });
  } catch (err) {
    outdate(id);
    send(id, { type: "mergeFailed", refusal: refusalOf(err), at: Date.now() });
  }
  if (flowOf(id).press === "looking") await look(id);
}

export async function pressUndo(id: string): Promise<string | null> {
  if (!send(id, { type: "undo" })) return null;
  outdate(id);
  try {
    const undo = await undoMerge(id);
    outdate(id);
    send(undo.card_id, { type: "read", view: undo, at: Date.now() });
    send(id, { type: "undone", card: undo.card_id });
    return undo.card_id;
  } catch (err) {
    send(id, { type: "undoFailed", reason: undoRefusalOf(err) });
    return null;
  }
}

const notes = new Map<string, string>();

async function placeFor({ project, part }: MergeView): Promise<Place> {
  const { slug, name } = project!;
  if (part) {
    const limit = pause(PART_LIMIT_MS).then(() => null);
    const map = await Promise.race([getProjectMap(slug), limit]).catch(() => null);
    const found = map?.map?.parts.find((p) => p.id === part);
    if (found) return { kind: "part", id: part, name: found.name };
  }
  return { kind: "project", id: slug, name };
}

export async function leaveNote(id: string) {
  const view = flowOf(id).view;
  if (!view?.project || !send(id, { type: "note" })) return;
  const key = `${id}:${view.head_sha}`;
  const noteId = notes.get(key) ?? newCommentId();
  notes.set(key, noteId);
  try {
    await postComment(view.project.slug, { id: noteId, on: await placeFor(view), text: askWords(view), reader: "claude" });
    send(id, { type: "noted" });
  } catch {
    send(id, { type: "noteFailed" });
  }
}

export async function takeNoteBack(id: string) {
  const key = `${id}:${flowOf(id).noted}`;
  const noteId = notes.get(key);
  if (!noteId || !send(id, { type: "unnote" })) return;
  try {
    await patchComment(noteId, { closed: true });
    notes.delete(key);
    send(id, { type: "unnoted" });
  } catch {
    send(id, { type: "unnoteFailed" });
  }
}

export function useMergeFlow(id: string | null): Flow {
  const flow = useFlows((s) => (id ? s.flows[id] : undefined)) ?? FRESH;

  useEffect(() => {
    if (!id) return;
    void readMerge(id);
    const onVisible = () => {
      if (!document.hidden) void readMerge(id);
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      document.removeEventListener("visibilitychange", onVisible);
      outdate(id);
      send(id, { type: "leave" });
    };
  }, [id]);

  const every = id ? pollEvery(flow) : null;
  const merged = flow.view?.state === "merged";
  useEffect(() => {
    if (!id || !every) return;
    const until = merged ? Date.now() + FOLLOW_MS : Infinity;
    const timer = setInterval(() => {
      if (Date.now() > until) clearInterval(timer);
      else if (!document.hidden) void readMerge(id);
    }, every);
    return () => clearInterval(timer);
  }, [id, every, merged]);

  return flow;
}
