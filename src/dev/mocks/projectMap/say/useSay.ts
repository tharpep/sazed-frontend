import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import type { ProjectMap } from "@/api/projectMap";

import { applyChanges, placeKey, type Change, type Comment, type Place, type Reader } from "./comments";
import { newCard, seeds, type SaySet } from "./seeds";

const ACCEPT_MS = 500;
const READING_MS = 1_000;
const WORKING_MS = 1_600;
const RESULT_MS = 2_200;
const DOUBLE_TAP_MS = 500;
const READER_KEY = "mock-say-reader";
const DRAFTS_KEY = "mock-say-drafts:";

const NEW_NAMES: Record<string, string> = {
  you: "The walker",
  app: "On your phone",
  world: "The way",
  place: "Where you can go",
  others: "People you meet",
  offline: "No signal",
  walk: "One outing",
  route: "Your line",
  pace: "Speed and rest",
  weather: "Sky and light",
  logbook: "Kept sightings",
  watch: "On your wrist",
  rangers: "What is closed",
  proof: "Checked on foot",
  base: "Behind it all",
};

const CAR_PARKS = [
  ["item:d2", "Name the car parks"],
  ["item:d12", "Name the car parks, pass 2"],
];

const PRESS = /\b(approve|merge|start|close|finish)\b/i;

function ignoreSecondTap() {
  const swallow = (e: Event) => {
    e.stopPropagation();
    e.preventDefault();
  };
  document.addEventListener("click", swallow, true);
  setTimeout(() => document.removeEventListener("click", swallow, true), DOUBLE_TAP_MS);
}

type Result = Partial<Comment> & Pick<Comment, "state">;

const sentence = (text: string) => {
  const line = text.trim().split("\n")[0];
  return `${line[0].toUpperCase()}${line.slice(1)}`.replace(/[.!]$/, "");
};

function renameTo(comment: Comment, data: ProjectMap): Change | null {
  if (comment.on.kind !== "part") return null;
  const part = data.map?.parts.find((p) => p.id === comment.on.id);
  const asked = comment.text.match(/\bcall (?:it|this) (.+)/i)?.[1];
  const to = asked ? sentence(asked) : NEW_NAMES[comment.on.id];
  return part && to && part.name !== to ? { kind: "words", part: part.id, field: "name", from: part.name, to } : null;
}

function resultOf(comment: Comment, data: ProjectMap, turn: () => number): Result {
  const on = comment.on;
  const step = on.kind === "step" ? data.road.steps.find((s) => s.id === on.id) : undefined;
  const verb = comment.text.match(PRESS)?.[1].toLowerCase();
  if (verb)
    return {
      state: "done",
      answer: `A comment can't ${verb} anything. ${step?.cards.length ? "Open the card and press it there." : "Open its card on the board and press it there."}`,
      press: step?.cards[0],
    };
  if (comment.picked === "A box of its own")
    return {
      state: "done",
      answer: "It has its own box now, next to Weather.",
      changes: [{ kind: "box", part: { id: "daylight", name: "Daylight", what: "When it gets dark", in: "walk" } }],
    };
  if (comment.id === "asks")
    return {
      state: "done",
      answer: "It stays with Weather, and the box says so.",
      changes: [{ kind: "words", part: "weather", field: "what", from: "Rain, wind and light", to: "Rain, wind, light and when it gets dark" }],
    };
  if (comment.id === "failed")
    return {
      state: "done",
      answer: "Both car park cards sit here now. They were on The phone app.",
      changes: CAR_PARKS.map(([card, title]) => ({ kind: "placed", card, title, from: "The phone app", to: "place", toName: "Paths and places" })),
    };
  const rename = turn() % 2 === 0 ? renameTo(comment, data) : null;
  if (rename?.kind === "words") return { state: "done", answer: "I gave the box a new name and left everything else as it was.", changes: [rename] };
  const part = on.kind === "part" ? on.id : (step?.parts[0] ?? null);
  return {
    state: "done",
    answer: "That is building work, so it is a card now. It waits on the board until you plan it.",
    changes: [{ kind: "card", card: newCard(`said-${comment.id}`, sentence(comment.picked ? `${comment.text} ${comment.picked}` : comment.text), part) }],
  };
}

const kept = <T,>(key: string, fallback: T): T => {
  try {
    return (JSON.parse(sessionStorage.getItem(key) ?? "null") as T | null) ?? fallback;
  } catch {
    return fallback;
  }
};

export function useSay(set: SaySet, base: () => ProjectMap, draft: string | null) {
  const [comments, setComments] = useState<Comment[]>(() => seeds(set));
  const [drafts, setDrafts] = useState<Record<string, string>>(() => ({ ...kept(DRAFTS_KEY + set, {}), ...(draft ? { [draft]: "This sounds like a forecast. It is more about the light." } : {}) }));
  const [reader, setReaderNow] = useState<Reader>(() => kept(READER_KEY, "sazed"));
  const latest = useRef(comments);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const failures = useRef(0);
  const turns = useRef(0);

  const change = useCallback((next: (was: Comment[]) => Comment[]) => {
    const was = latest.current;
    latest.current = next(was);
    setComments(latest.current);
    const made = (list: Comment[]) => JSON.stringify(list.map((c) => (c.undone ? null : c.changes)));
    if (made(was) !== made(latest.current)) window.dispatchEvent(new Event("focus"));
  }, []);

  const edit = useCallback(
    (id: string, over: Partial<Comment>) => change((was) => was.map((c) => (c.id === id ? { ...c, ...over } : c))),
    [change]
  );

  useEffect(() => () => timers.current.forEach(clearTimeout), []);
  useEffect(() => sessionStorage.setItem(DRAFTS_KEY + set, JSON.stringify(drafts)), [drafts, set]);
  useEffect(() => sessionStorage.setItem(READER_KEY, JSON.stringify(reader)), [reader]);

  const mapNow = useCallback(() => applyChanges(base(), latest.current), [base]);

  const work = useCallback(
    (id: string) => {
      const after = (ms: number, run: () => void) => timers.current.push(setTimeout(run, ms));
      after(READING_MS, () => edit(id, { state: "reading" }));
      after(READING_MS + WORKING_MS, () => edit(id, { state: "working" }));
      after(READING_MS + WORKING_MS + RESULT_MS, () => {
        const comment = latest.current.find((c) => c.id === id);
        if (comment) edit(id, resultOf(comment, mapNow(), () => turns.current++));
      });
    },
    [edit, mapNow]
  );

  const once = useCallback((run: () => void) => {
    ignoreSecondTap();
    run();
  }, []);

  const send = useCallback(
    (on: Place, text: string) =>
      new Promise<string>((resolve, reject) => {
        setTimeout(() => {
          if (set === "failed" && failures.current++ === 0) return reject(new Error("offline"));
          const id = `new-${Date.now()}`;
          change((was) => [{ id, on, text, at: Date.now(), state: reader === "claude" ? "kept" : "sent" }, ...was]);
          if (reader === "sazed") work(id);
          resolve(id);
        }, ACCEPT_MS);
      }),
    [change, reader, set, work]
  );

  const reply = useCallback(
    (id: string, picked: string) => {
      edit(id, { state: "sent", picked, choices: undefined });
      work(id);
    },
    [edit, work]
  );

  const again = useCallback(
    (id: string) => {
      edit(id, { state: "sent", answer: undefined });
      work(id);
    },
    [edit, work]
  );

  return useMemo(
    () => ({
      comments,
      reader,
      setReader: setReaderNow,
      draft: (on: Place) => drafts[placeKey(on)] ?? "",
      setDraft: (on: Place, text: string) => setDrafts((was) => ({ ...was, [placeKey(on)]: text })),
      send,
      reply: (id: string, picked: string) => once(() => reply(id, picked)),
      again: (id: string) => once(() => again(id)),
      undo: (id: string) => once(() => edit(id, { undone: true })),
      close: (id: string) => once(() => edit(id, { closed: true })),
      reopen: (id: string) => once(() => edit(id, { closed: false })),
      mapNow,
    }),
    [comments, reader, drafts, send, reply, again, once, edit, mapNow]
  );
}

export type Say = ReturnType<typeof useSay>;
