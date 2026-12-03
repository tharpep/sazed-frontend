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

/** The whole screen's palette. Day follows the console's theme; night forces the dark palette and
 * dims it to the shell step, so a light console theme never lights the room. */
export function screenClass(night: boolean): string {
  return night ? "dark bg-sidebar text-muted" : "bg-bg text-ink";
}
