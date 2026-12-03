import { appendToDraft, NEW_CHAT_DRAFT } from "@/features/chat/draftStore";
import { startNewChat } from "@/features/chat/openSession";
import { askText } from "./document";

export function canShare(): boolean {
  return typeof navigator !== "undefined" && typeof navigator.share === "function";
}

/** Call inside the tap itself. iPhone Safari refuses a clipboard write that starts after an
 * await, so text still loading goes in as a ClipboardItem promise, which Safari holds open. */
export function copyText(text: string | Promise<string>): Promise<void> {
  if (typeof text === "string") return navigator.clipboard.writeText(text);
  if (typeof ClipboardItem !== "undefined") {
    const blob = text.then((t) => new Blob([t], { type: "text/plain" }));
    return navigator.clipboard.write([new ClipboardItem({ "text/plain": blob })]);
  }
  return text.then((t) => navigator.clipboard.writeText(t));
}

export async function shareText(title: string, text: string): Promise<void> {
  try {
    await navigator.share({ title, text });
  } catch (err) {
    if (!(err instanceof DOMException && err.name === "AbortError")) throw err;
  }
}

/** Opens a new chat with the notes in its draft, unsent, so Pryce types his question under them. */
export function askSazed(topic: string | null, document: string) {
  startNewChat();
  appendToDraft(NEW_CHAT_DRAFT, askText(topic, document));
}
