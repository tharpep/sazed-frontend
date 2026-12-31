import { useEffect } from "react";
import { create } from "zustand";

import { patchComment, postComment, type CommentState, type Place } from "@/api/comments";
import { getMergeLive, getMergeView, mergeCard, refusalOf, undoMerge, undoRefusalOf, type MergeView } from "@/api/merging";
import { getProjectMap } from "@/api/projectMap";

import { flowReducer, FRESH, noteKey, pollEvery, type Flow, type FlowEvent } from "./flow";
import { askWords } from "./words";

export const FOLLOW_MS = 15 * 60_000;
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
const reading = new Map<string, number>();

const epochOf = (id: string) => epochs.get(id) ?? 0;
const outdate = (id: string) => epochs.set(id, epochOf(id) + 1);
const pause = (ms: number) => new Promise((done) => setTimeout(done, ms));

async function hear(id: string, ask: () => Promise<FlowEvent>) {
  const epoch = epochOf(id);
  if (reading.get(id) === epoch) return;
  reading.set(id, epoch);
  try {
    const event = await ask();
    if (epochOf(id) === epoch) send(id, event);
  } catch {
    if (epochOf(id) === epoch && !(document.hidden && flowOf(id).press === "looking")) send(id, { type: "readFailed", at: Date.now() });
  } finally {
    if (reading.get(id) === epoch) reading.delete(id);
  }
}

export const readMerge = (id: string) =>
  hear(id, async () => {
    const at = Date.now();
    return { type: "read", view: await getMergeView(id), at };
  });

export const followMerge = (id: string) =>
  hear(id, async () => ({ type: "followed", ...(await getMergeLive(id)), at: Date.now() }));

export async function pressMerge(id: string, head: string) {
  if (!send(id, { type: "merge", head, at: Date.now() })) return;
  outdate(id);
  try {
    const view = await mergeCard(id, head);
    outdate(id);
    send(id, { type: "merged", view, at: Date.now() });
  } catch (err) {
    outdate(id);
    send(id, { type: "mergeFailed", refusal: refusalOf(err), at: Date.now() });
  }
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

function noteIdOf(card: string, about: string): string {
  let hash = 0x6c62272e07bb014262b821756295c58dn;
  for (const byte of new TextEncoder().encode(`${card}:${about}`))
    hash = BigInt.asUintN(128, (hash ^ BigInt(byte)) * 0x1000000000000000000013bn);
  const hex = hash.toString(16).padStart(32, "0");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-8${hex.slice(13, 16)}-a${hex.slice(17, 20)}-${hex.slice(20)}`;
}

const TAKEN: ReadonlySet<CommentState> = new Set<CommentState>(["asks", "done", "failed"]);
const BEING_READ: ReadonlySet<CommentState> = new Set<CommentState>(["reading", "working"]);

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
  const about = view && noteKey(view);
  if (!view?.project || !about || !send(id, { type: "note" })) return;
  const noteId = noteIdOf(id, about);
  try {
    const note = await postComment(view.project.slug, { id: noteId, on: await placeFor(view), text: askWords(view), reader: "claude" });
    if (note.closed || TAKEN.has(note.state))
      await patchComment(noteId, { closed: false, ...(!BEING_READ.has(note.state) && { reader: "claude" }) });
    send(id, { type: "noted", about });
  } catch {
    send(id, { type: "noteFailed" });
  }
}

export async function takeNoteBack(id: string) {
  const about = flowOf(id).noted;
  if (!about || !send(id, { type: "unnote" })) return;
  try {
    await patchComment(noteIdOf(id, about), { closed: true });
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
      if (document.hidden) return;
      outdate(id);
      send(id, { type: "woke", at: Date.now() });
      void readMerge(id);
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
    let left = merged ? FOLLOW_MS / every : Infinity;
    const ask = merged ? followMerge : readMerge;
    const timer = setInterval(() => {
      if (document.hidden) return;
      if (left-- > 0) return void ask(id);
      clearInterval(timer);
      send(id, { type: "followEnded" });
    }, every);
    return () => clearInterval(timer);
  }, [id, every, merged]);

  return flow;
}
