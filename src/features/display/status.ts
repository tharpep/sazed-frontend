import type { ToolCall } from "@/mock/data";
import type { Phase } from "./useVoice";

export interface StatusInput {
  phase: Phase;
  conversation: boolean;
  canListen: boolean;
  interrupts: boolean;
  tools: ToolCall[];
}

/** The line under the date: what Sazed is doing, in words. */
export function statusLine({ phase, conversation, canListen, interrupts, tools }: StatusInput): { text: string; live: boolean } {
  if (phase === "listening") return { text: "Listening", live: true };
  if (phase === "thinking") return { text: [...tools].reverse().find((t) => !t.done)?.label ?? "Thinking", live: true };
  if (phase === "speaking") return { text: interrupts ? "Speaking, say stop or just talk" : "Speaking", live: true };
  if (!canListen) return { text: "No mic here, type to ask", live: false };
  return { text: conversation ? "Mic on, say Sazed" : "Mic off until you tap", live: false };
}

/** The talk button's words; the status line above it already says what Sazed is doing. */
export function talkLabel(phase: Phase, canListen: boolean): string {
  if (phase !== "idle") return "Tap to stop";
  return canListen ? "Tap to talk" : "Type to ask";
}

export const TURN_LINGER_MS = 90_000;
export const WAKE_MS = 30_000;

export interface NightInput {
  nightHours: boolean;
  engaged: boolean;
  sinceTurnMs: number;
  sinceTapMs: number;
}

/** At night only a real turn (and 90 s after it) or a tap (for 30 s) lifts the night face; speech
 * in the room without the wake word does not. */
export function showsNightFace({ nightHours, engaged, sinceTurnMs, sinceTapMs }: NightInput): boolean {
  return nightHours && !engaged && sinceTurnMs >= TURN_LINGER_MS && sinceTapMs >= WAKE_MS;
}

/** The whole screen's palette. Day follows the console's theme; night forces the dark palette and
 * dims it to the shell step, so a light console theme never lights the room. */
export function screenClass(night: boolean): string {
  return night ? "dark bg-sidebar text-muted-foreground" : "bg-bg text-ink";
}
