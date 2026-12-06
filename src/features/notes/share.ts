import { appendToDraft, NEW_CHAT_DRAFT } from "@/features/chat/draftStore";
import { openMainConversation } from "@/features/chat/openSession";
import { useChatStore } from "@/store/chatStore";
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

export async function askSazed(topic: string | null, document: string) {
  await openMainConversation();
  appendToDraft(useChatStore.getState().sessionId ?? NEW_CHAT_DRAFT, askText(topic, document));
}
