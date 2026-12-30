import type { Change, Comment, CommentPatch, NewComment } from "@/api/comments";
import type { MapCard, ProjectMap } from "@/api/projectMap";

import { projectMap } from "../data";
import { newCard, said, seeds, type SaySet } from "./seeds";

const READING_MS = 1_000;
const WORKING_MS = 2_600;
const RESULT_MS = 4_800;

const CAR_PARKS = [
  ["item:d2", "Name the car parks"],
  ["item:d12", "Name the car parks, pass 2"],
];

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

function applyChange(data: ProjectMap, change: Change): ProjectMap {
  if (!data.map) return data;
  const parts = (next: NonNullable<ProjectMap["map"]>["parts"]) => ({ ...data, map: { ...data.map!, parts: next } });
  switch (change.kind) {
    case "words":
      return parts(data.map.parts.map((p) => (p.id === change.part ? { ...p, [change.field]: change.to } : p)));
    case "moved":
      return parts(data.map.parts.map((p) => (p.id === change.part ? { ...p, in: change.to, at: null } : p)));
    case "box":
      return parts([...data.map.parts, { ...change.part, at: null }]);
    case "placed":
      return { ...data, cards: data.cards.map((c) => (c.id === change.card ? { ...c, part: change.to } : c)) };
    case "card": {
      const card: MapCard = newCard(change.card.id.slice("item:".length), change.card.title, change.card.part);
      return { ...data, cards: [...data.cards, card] };
    }
  }
}

function resultOf(comment: Comment, data: ProjectMap): Partial<Comment> {
  const step = comment.on.kind === "step" ? data.road.steps.find((s) => s.id === comment.on.id) : undefined;
  const verb = comment.text.match(/\b(approve|merge|start|close|finish)\b/i)?.[1].toLowerCase();
  if (verb) return { state: "done", answer: `A comment can't ${verb} anything. Open the card and press it there.`, press: step?.cards[0] ?? null };
  if (comment.picked === "A box of its own")
    return {
      state: "done",
      answer: "It has its own box now, next to Weather.",
      changes: [{ kind: "box", part: { id: "daylight", name: "Daylight", what: "When it gets dark", in: "walk" } }],
    };
  if (comment.id === "failed")
    return {
      state: "done",
      answer: "Both car park cards sit here now.",
      changes: CAR_PARKS.map(([card, title]) => ({ kind: "placed", card, title, from: "app", to: "place", toName: "Paths and places" })),
    };
  const part = comment.on.kind === "part" ? comment.on.id : (step?.parts[0] ?? null);
  const card = newCard(`said-${comment.id}`, comment.text.split("\n")[0].replace(/[.!]$/, ""), part);
  return {
    state: "done",
    answer: "That is building work, so it is a card now. It waits on the board until you plan it.",
    changes: [{ kind: "card", card: { id: card.id, title: card.title, part } }],
  };
}

export function createSayServer(set: SaySet, moved: boolean) {
  const comments = seeds(set);
  let sends = 0;

  const map = (): ProjectMap => {
    const oldest = [...comments].sort((a, b) => a.at.localeCompare(b.at));
    return oldest.flatMap((c) => (c.undone ? [] : c.changes)).reduce(applyChange, projectMap(set === "long" ? "worst" : "real"));
  };

  const work = (comment: Comment) => {
    const later = (ms: number, run: () => Partial<Comment>) =>
      setTimeout(() => comment.reader === "sazed" && !comment.closed && Object.assign(comment, run()), ms);
    later(READING_MS, () => ({ state: "reading" }));
    later(WORKING_MS, () => ({ state: "working" }));
    later(RESULT_MS, () => resultOf(comment, map()));
  };

  const answer = (path: string, init?: RequestInit): Response | null => {
    const method = init?.method ?? "GET";
    const body = (init?.body ? JSON.parse(String(init.body)) : {}) as unknown;
    if (moved && path.endsWith("/look"))
      return json({ moved: { since: new Date(Date.now() - 86_400_000).toISOString(), cards: [], steps: ["g2"], parts: ["weather", "route"], opened: [] } });
    if (/^\/board\/projects\/[^/]+\/comments$/.test(path)) {
      if (method === "GET") return json({ comments });
      if (set === "failed" && sends++ === 0) return json({ detail: "offline" }, 500);
      const { id, on, text, reader } = body as NewComment;
      const before = comments.find((c) => c.id === id);
      if (before) return json(before);
      const next = said(id, on, 0, reader === "claude" ? "kept" : "sent", text, { reader });
      comments.unshift(next);
      if (reader === "sazed") work(next);
      return json(next, 201);
    }
    const one = path.match(/^\/board\/comments\/([^/]+?)(\/undo)?$/);
    if (!one) return null;
    const comment = comments.find((c) => c.id === decodeURIComponent(one[1]));
    if (!comment) return json({ detail: "no such comment" }, 404);
    if (one[2]) {
      comment.undone = true;
      return json(comment);
    }
    const { closed, picked, reader } = body as CommentPatch;
    if (reader && (comment.state === "reading" || comment.state === "working"))
      return json({ detail: `${comment.reader} is ${comment.state} this comment` }, 409);
    if (closed !== undefined) comment.closed = closed;
    if (picked !== undefined) comment.picked = picked;
    if (reader) comment.reader = reader;
    if (reader || picked !== undefined) {
      Object.assign(comment, { state: comment.reader === "claude" ? "kept" : "sent", by: null });
      if (comment.reader === "sazed") work(comment);
    }
    return json(comment);
  };

  return { map, answer };
}

export type SayServer = ReturnType<typeof createSayServer>;
