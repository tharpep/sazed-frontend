import type { RawMessage } from "@/api/conversations";
import { withoutClockLine } from "@/features/chat/clockLine";
import type { ToolCall, UIBlock } from "@/mock/data";
import { rawMessagesToMessages } from "@/store/chatStore";

/** Why an answer stopped early: Pryce spoke over it, or tapped stop. */
export type Cut = "spoke" | "stopped";

export interface Exchange {
  question: string;
  answer: string;
  tools: ToolCall[];
  uiBlocks: UIBlock[];
  error: string | null;
  at: number | null;
  cut: Cut | null;
}

// Four questions and answers fill the Pixel's thread column at the Display's type sizes; older
// turns stay in the session on the server.
export const KEPT_EXCHANGES = 4;

// Sazed stores a Display turn as clock line + _screen_block(screen) + question (app/agent/loop.py).
const SCREEN_BLOCK = /^\[On screen\]\n(?:[-*] [^\n]*\n)*/;

/** Pryce's own words from a stored user row: no clock line, no [On screen] block. */
export function spokenQuestion(stored: string): string {
  return withoutClockLine(stored).replace(SCREEN_BLOCK, "");
}

export function newExchange(question: string, at: number | null): Exchange {
  return { question, answer: "", tools: [], uiBlocks: [], error: null, at, cut: null };
}

export function keepRecent(exchanges: Exchange[], max = KEPT_EXCHANGES): Exchange[] {
  return exchanges.length > max ? exchanges.slice(-max) : exchanges;
}

/** The Display session's stored rows as the thread shows them: one exchange per question, the
 * answer's text, tools and cards folded into it, keeping the last few. */
export function exchangesFromConversation(raw: RawMessage[], max = KEPT_EXCHANGES): Exchange[] {
  const askedAt = raw.filter((r) => r.role === "user" && typeof r.content === "string").map((r) => Date.parse(r.timestamp));
  const out: Exchange[] = [];
  let asked = 0;
  for (const m of rawMessagesToMessages(raw)) {
    if (m.role === "user") {
      const at = askedAt[asked++];
      out.push(newExchange(spokenQuestion(m.content), Number.isNaN(at) ? null : at));
      continue;
    }
    const last = out[out.length - 1];
    if (!last) continue;
    const text: string[] = last.answer ? [last.answer] : [];
    for (const b of m.blocks ?? []) {
      if (b.type === "text") text.push(b.content);
      else if (b.type === "ui") last.uiBlocks.push(b);
      else last.tools.push({ name: b.name, category: b.category, label: b.label, done: b.done, status: b.status, error: b.error });
    }
    last.answer = text.join("\n\n");
  }
  return keepRecent(out, max);
}
