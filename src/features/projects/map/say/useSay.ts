import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { ApiError } from "@/api/client";
import { listComments, patchComment, postComment, undoComment, type Comment, type CommentPatch, type Place, type Reader } from "@/api/comments";
import { errorText } from "@/api/homelab";

import { placeKey, withSazed } from "./comments";

const FOLLOW_STEP_MS = 2_000;
const FOLLOW_MS = 180_000;
const DOUBLE_TAP_MS = 500;
const LIST_LIMIT_MS = 30_000;
const NOT_DONE = "Couldn't do that. Try again.";

interface Kept {
  drafts: Record<string, string>;
  readers: Record<string, Reader>;
}

const storeKey = (slug: string) => `sazed:say:${slug}`;

function readKept(slug: string): Kept {
  try {
    const found = JSON.parse(localStorage.getItem(storeKey(slug)) ?? "null") as Partial<Kept> | null;
    return { drafts: found?.drafts ?? {}, readers: found?.readers ?? {} };
  } catch {
    return { drafts: {}, readers: {} };
  }
}

function writeKept(slug: string, kept: Kept) {
  try {
    localStorage.setItem(storeKey(slug), JSON.stringify(kept));
  } catch {
    return;
  }
}

const gained = (was: Comment | undefined, next: Comment) =>
  next.changes.length > (was?.changes.length ?? 0) || (next.undone && was !== undefined && !was.undone);

export function useSay(slug: string) {
  const [comments, setComments] = useState<Comment[] | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);
  const [off, setOff] = useState(false);
  const [revision, setRevision] = useState(0);
  const [refused, setRefused] = useState<{ id: string; text: string } | null>(null);
  const [sending, setSending] = useState<string[]>([]);
  const [unsent, setUnsent] = useState<string[]>([]);
  const [kept, setKept] = useState(() => readKept(slug));

  const held = useRef<Comment[] | null>(null);
  const answered = useRef(false);
  const keptNow = useRef(kept);
  const flight = useRef(false);
  const queued = useRef(false);
  const acted = useRef(0);
  const busy = useRef(new Set<string>());
  const tapped = useRef(-Infinity);
  const since = useRef(new Map<string, number>());
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const left = useRef(false);

  const apply = useCallback((next: Comment[]) => {
    const was = held.current;
    if (was && next.some((c) => gained(was.find((w) => w.id === c.id), c))) setRevision((n) => n + 1);
    held.current = next;
    setComments(next);
  }, []);

  const { load, follow } = useMemo(() => {
    function follow() {
      clearTimeout(timer.current);
      if (left.current) return;
      const now = Date.now();
      const waiting = (held.current ?? []).filter((c) => !c.closed && withSazed(c));
      since.current = new Map(waiting.map((c) => [c.id, since.current.get(c.id) ?? now]));
      if (![...since.current.values()].some((at) => now - at < FOLLOW_MS)) return;
      timer.current = setTimeout(() => !document.hidden && load(), FOLLOW_STEP_MS);
    }
    function load() {
      if (!flight.current) ask();
    }
    function ask() {
      flight.current = true;
      const asked = acted.current;
      const stop = new AbortController();
      const limit = setTimeout(() => stop.abort(), LIST_LIMIT_MS);
      listComments(slug, stop.signal)
        .then(
          (next) => {
            if (asked !== acted.current) {
              queued.current = true;
              return;
            }
            answered.current = true;
            setLoaded(true);
            setFailed(false);
            setOff(false);
            apply(next);
          },
          (err: unknown) => {
            if (err instanceof ApiError && err.status === 404 && !answered.current) setOff(true);
            else setFailed(true);
          }
        )
        .finally(() => {
          clearTimeout(limit);
          flight.current = false;
          if (!queued.current) return follow();
          queued.current = false;
          ask();
        });
    }
    return { load, follow };
  }, [slug, apply]);

  const loadAgain = useCallback(() => {
    if (flight.current) queued.current = true;
    else load();
  }, [load]);

  useEffect(() => {
    left.current = false;
    return () => {
      left.current = true;
      clearTimeout(timer.current);
    };
  }, []);

  const keep = useCallback(
    (change: (was: Kept) => Kept) => {
      keptNow.current = change(keptNow.current);
      setKept(keptNow.current);
      writeKept(slug, keptNow.current);
    },
    [slug]
  );

  const setDraft = useCallback(
    (on: Place, text: string) => keep((was) => ({ ...was, drafts: { ...was.drafts, [placeKey(on)]: text } })),
    [keep]
  );

  const upsert = useCallback(
    (next: Comment) => {
      const was = held.current ?? [];
      apply(was.some((c) => c.id === next.id) ? was.map((c) => (c.id === next.id ? next : c)) : [next, ...was]);
      follow();
    },
    [apply, follow]
  );

  const tap = useCallback((key: string) => {
    if (busy.current.has(key) || Date.now() - tapped.current < DOUBLE_TAP_MS) return false;
    busy.current.add(key);
    tapped.current = Date.now();
    setRefused(null);
    return true;
  }, []);

  const refuse = useCallback(
    (id: string, err: unknown) => {
      const said = err instanceof ApiError && err.status === 409;
      setRefused({ id, text: said ? errorText(err) : NOT_DONE });
      loadAgain();
    },
    [loadAgain]
  );

  const change = useCallback(
    (id: string, run: () => Promise<Comment>) => {
      if (!tap(id)) return;
      run()
        .then(
          (next) => {
            acted.current++;
            upsert(next);
          },
          (err: unknown) => {
            acted.current++;
            refuse(id, err);
          }
        )
        .finally(() => busy.current.delete(id));
    },
    [tap, upsert, refuse]
  );

  const patch = (id: string, over: CommentPatch) => change(id, () => patchComment(id, over));

  async function say(on: Place, run: (words: string) => Promise<Comment>, answering?: string): Promise<string | null> {
    const key = placeKey(on);
    const draft = keptNow.current.drafts[key] ?? "";
    const lock = answering ?? `say:${key}`;
    if (!draft.trim() || !tap(lock)) return null;
    const without = (keys: string[]) => keys.filter((k) => k !== key);
    setUnsent(without);
    setSending((was) => [...without(was), key]);
    try {
      const next = await run(draft.trim());
      acted.current++;
      upsert(next);
      if (keptNow.current.drafts[key] === draft) setDraft(on, "");
      if (!answered.current) loadAgain();
      return next.id;
    } catch (err) {
      acted.current++;
      if (answering && err instanceof ApiError && err.status === 409) refuse(answering, err);
      else setUnsent((was) => [...without(was), key]);
      return null;
    } finally {
      busy.current.delete(lock);
      setSending(without);
    }
  }

  const readerOf = (on: Place): Reader => kept.readers[placeKey(on)] ?? "sazed";

  return {
    comments: comments ?? [],
    heard: !off && (comments !== null || failed),
    loaded,
    revision,
    refused,
    load,
    readerOf,
    setReader: (on: Place, reader: Reader) => keep((was) => ({ ...was, readers: { ...was.readers, [placeKey(on)]: reader } })),
    draft: (on: Place) => kept.drafts[placeKey(on)] ?? "",
    setDraft,
    sending: (on: Place) => sending.includes(placeKey(on)),
    unsent: (on: Place) => unsent.includes(placeKey(on)),
    send: (on: Place) => say(on, (text) => postComment(slug, { on, text, reader: readerOf(on) })),
    answerInWords: (on: Place, id: string) => say(on, (picked) => patchComment(id, { picked }), id),
    reply: (id: string, picked: string) => patch(id, { picked }),
    handTo: (id: string, reader: Reader) => patch(id, { reader }),
    undo: (id: string) => change(id, () => undoComment(id)),
    close: (id: string) => patch(id, { closed: true }),
    reopen: (id: string) => patch(id, { closed: false }),
  };
}

export type Say = ReturnType<typeof useSay>;
