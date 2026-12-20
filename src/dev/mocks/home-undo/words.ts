import type { Outcome, UndoState } from "./data";

export interface UndoWords {
  tone: "neutral" | "warn" | "err";
  lead: string;
  body: string;
  next: UndoState;
}

export const UNDO_WORDS: Record<Outcome, UndoWords> = {
  ok: { tone: "neutral", lead: "Back in the inbox.", body: "The note is as it was. The sweep leaves it until you edit it.", next: "undone" },
  held: {
    tone: "warn",
    lead: "The undo waits for your OK.",
    body: "The strict line holds it. Approve it in Held for you on Home.",
    next: "held",
  },
  already: { tone: "neutral", lead: "Already undone.", body: "It was put back earlier. The list is reloaded.", next: "undone" },
  running: { tone: "warn", lead: "An undo is already running.", body: "Give it a moment. The list is reloaded.", next: "ready" },
  filing: { tone: "warn", lead: "The filing hasn't finished.", body: "Undo it once it's done.", next: "ready" },
  changed: {
    tone: "warn",
    lead: "The note changed since it was filed.",
    body: "Undo would lose your edit, so nothing changed. Move it by hand in Notes.",
    next: "ready",
  },
  moved: { tone: "warn", lead: "The note was moved or deleted.", body: "Nothing changed.", next: "ready" },
  taken: {
    tone: "warn",
    lead: "That name is taken in the inbox.",
    body: "Rename or file the other note, then undo again.",
    next: "ready",
  },
  refused: {
    tone: "err",
    lead: "The vault can't undo this one.",
    body: "It was filed before the vault kept a copy to restore.",
    next: "ready",
  },
  unfinished: {
    tone: "err",
    lead: "The undo didn't finish.",
    body: "Check the inbox before you try again.",
    next: "ready",
  },
  offline: { tone: "err", lead: "Couldn't reach Sazed.", body: "Nothing changed. Try again.", next: "ready" },
};

export const SHEET_NOTE = "Today and yesterday. Fine marks a line as seen. Undo puts a filed note back.";
