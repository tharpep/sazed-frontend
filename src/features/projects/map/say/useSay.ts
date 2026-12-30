import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { ApiError } from "@/api/client";
import {
  listComments,
  newCommentId,
  patchComment,
  postComment,
  undoComment,
  type Comment,
  type CommentPatch,
  type Place,
  type Reader,
} from "@/api/comments";
import { errorText } from "@/api/homelab";

import { answerKey, isAnswerKey, placeKey, withSazed } from "./comments";

const FOLLOW_STEP_MS = 2_000;
const FOLLOW_MS = 180_000;
const DOUBLE_TAP_MS = 500;
const LIST_LIMIT_MS = 30_000;
const CHECK_MS = 2_000;
const NOT_DONE = "Couldn't do that. Try again.";

interface Try {
  id: string;
  text: string;
  reader: Reader;
}

interface Kept {
  drafts: Record<string, string>;
  readers: Record<string, Reader>;
  tries: Record<string, Try>;
}

const storeKey = (slug: string) => `sazed:say:${slug}`;

function readKept(slug: string): Kept {
  try {
    const found = JSON.parse(localStorage.getItem(storeKey(slug)) ?? "null") as Partial<Kept> | null;
    return { drafts: found?.drafts ?? {}, readers: found?.readers ?? {}, tries: found?.tries ?? {} };
  } catch {
    return { drafts: {}, readers: {}, tries: {} };
  }
}

function writeKept(slug: string, kept: Kept) {
  try {
    localStorage.setItem(storeKey(slug), JSON.stringify(kept));
  } catch {
    return;
  }
}

const without = <T,>(record: Record<string, T>, key: string): Record<string, T> =>
  Object.fromEntries(Object.entries(record).filter(([k]) => k !== key));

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
  const [running, setRunning] = useState<Record<string, string>>({});
  const [kept, setKept] = useState(() => readKept(slug));

  const held = useRef<Comment[] | null>(null);
  const answered = useRef(false);
  const keptNow = useRef(kept);
  const flight = useRef(false);
  const queued = useRef(false);
  const heardBy = useRef<(() => void)[]>([]);
  const acted = useRef(0);
  const busy = useRef(new Set<string>());
  const tapped = useRef(-Infinity);
  const since = useRef(new Map<string, number>());
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const left = useRef(false);

  const keep = useCallback(
    (change: (was: Kept) => Kept) => {
      keptNow.current = change(keptNow.current);
      setKept(keptNow.current);
      writeKept(slug, change(readKept(slug)));
    },
    [slug]
  );

  const sentAway = useCallback(
    (key: string, words: string) => {
      keep((was) => ({
        ...was,
        drafts: was.drafts[key]?.trim() === words ? without(was.drafts, key) : was.drafts,
        tries: was.tries[key]?.text === words ? without(was.tries, key) : was.tries,
      }));
      setUnsent((was) => was.filter((k) => k !== key));
    },
    [keep]
  );

  const settle = useCallback(
    (list: Comment[]) => {
      for (const [key, tried] of Object.entries(keptNow.current.tries))
        if (list.some((c) => c.id === tried.id)) sentAway(key, tried.text);
      if (!answered.current) return;
      const asking = new Set(list.filter((c) => c.state === "asks").map((c) => answerKey(c.id)));
      for (const key of Object.keys(keptNow.current.drafts))
        if (isAnswerKey(key) && !asking.has(key)) keep((was) => ({ ...was, drafts: without(was.drafts, key) }));
    },
    [keep, sentAway]
  );

  const apply = useCallback(
    (next: Comment[]) => {
      const was = held.current;
      if (was && next.some((c) => gained(was.find((w) => w.id === c.id), c))) setRevision((n) => n + 1);
      held.current = next;
      setComments(next);
      settle(next);
    },
    [settle]
  );

  const { load, loadAgain, reread, follow } = useMemo(() => {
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
    function loadAgain() {
      if (flight.current) queued.current = true;
      else ask();
    }
    function reread() {
      return new Promise<void>((heard) => {
        heardBy.current.push(heard);
        loadAgain();
      });
    }
    function ask() {
      flight.current = true;
      const asked = acted.current;
      const mine = heardBy.current.splice(0);
      const tell = () => mine.forEach((heard) => heard());
      const stop = new AbortController();
      const limit = setTimeout(() => stop.abort(), LIST_LIMIT_MS);
      listComments(slug, stop.signal)
        .then(
          (next) => {
            if (asked !== acted.current) {
              queued.current = true;
              heardBy.current.push(...mine);
              return;
            }
            answered.current = true;
            setLoaded(true);
            setFailed(false);
            setOff(false);
            apply(next);
            tell();
          },
          (err: unknown) => {
            if (err instanceof ApiError && err.status === 404 && !answered.current) setOff(true);
            else setFailed(true);
            tell();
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
    return { load, loadAgain, reread, follow };
  }, [slug, apply]);

  useEffect(() => {
    left.current = false;
    return () => {
      left.current = true;
      clearTimeout(timer.current);
    };
  }, []);

  const setDraft = useCallback(
    (key: string, text: string) => keep((was) => ({ ...was, drafts: { ...was.drafts, [key]: text } })),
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
    (id: string, act: string, run: () => Promise<Comment>) => {
      if (!tap(id)) return;
      setRunning((was) => ({ ...was, [id]: act }));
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
        .finally(() => {
          busy.current.delete(id);
          setRunning((was) => without(was, id));
        });
    },
    [tap, upsert, refuse]
  );

  const patch = (id: string, act: string, over: CommentPatch) => change(id, act, () => patchComment(id, over));

  async function deliver(key: string, lock: string, write: (words: string) => Promise<Comment>, answering?: string): Promise<string | null> {
    const words = (keptNow.current.drafts[key] ?? "").trim();
    if (!words || !tap(lock)) return null;
    const others = (keys: string[]) => keys.filter((k) => k !== key);
    setUnsent(others);
    setSending((was) => [...others(was), key]);
    if (answering) setRunning((was) => ({ ...was, [answering]: "answer" }));
    try {
      const next = await write(words);
      acted.current++;
      upsert(next);
      sentAway(key, words);
      if (!answered.current) loadAgain();
      return next.id;
    } catch (err) {
      acted.current++;
      if (answering && err instanceof ApiError && err.status === 409) {
        refuse(answering, err);
        return null;
      }
      const id = keptNow.current.tries[key]?.id;
      await Promise.race([reread(), new Promise((done) => setTimeout(done, CHECK_MS))]);
      if (id && keptNow.current.tries[key]?.id !== id) return id;
      setUnsent((was) => [...others(was), key]);
      return null;
    } finally {
      busy.current.delete(lock);
      setSending(others);
      if (answering) setRunning((was) => without(was, answering));
    }
  }

  const readerOf = (on: Place): Reader => kept.readers[placeKey(on)] ?? "sazed";

  function send(on: Place) {
    const key = placeKey(on);
    return deliver(key, `say:${key}`, (text) => {
      const reader = readerOf(on);
      const before = keptNow.current.tries[key];
      const id = before?.text === text && before.reader === reader ? before.id : newCommentId();
      keep((was) => ({ ...was, tries: { ...was.tries, [key]: { id, text, reader } } }));
      return postComment(slug, { id, on, text, reader });
    });
  }

  const pending = comments === null && !failed && !off;

  return {
    comments: comments ?? [],
    pending,
    heard: !off && !pending,
    loaded,
    revision,
    refused,
    load,
    readerOf,
    setReader: (on: Place, reader: Reader) => keep((was) => ({ ...was, readers: { ...was.readers, [placeKey(on)]: reader } })),
    draft: (key: string) => kept.drafts[key] ?? "",
    setDraft,
    sending: (key: string) => sending.includes(key),
    unsent: (key: string) => unsent.includes(key),
    running: (id: string): string | undefined => running[id],
    send,
    answerInWords: (id: string) => deliver(answerKey(id), id, (picked) => patchComment(id, { picked }), id),
    reply: (id: string, act: string, picked: string) => patch(id, act, { picked }),
    handTo: (id: string, act: string, reader: Reader) => patch(id, act, { reader }),
    undo: (id: string, act: string) => change(id, act, () => undoComment(id)),
    close: (id: string, act: string) => patch(id, act, { closed: true }),
    reopen: (id: string, act: string) => patch(id, act, { closed: false }),
  };
}

export type Say = ReturnType<typeof useSay>;
