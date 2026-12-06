import { create } from "zustand";
import type { Message, MessageBlock, ToolBlock, UIBlock } from "../mock/data";
import { postEditMessageStream, postMessageStream } from "../api/chat";
import type { StreamCallbacks } from "../api/chat";
import { deviceFor } from "../api/device";

// Device location enriches requests but must never gate them: geolocation can
// take seconds (or sit on a permission prompt) before resolving. Request it
// once in the background and read back whatever's cached at send time instead
// of awaiting it inline, so a slow/denied prompt can't stall every message.
let _cachedLocation: { latitude: number; longitude: number; accuracy?: number } | null = null;
let _locationRequested = false;

function _requestLocationInBackground(): void {
  if (_locationRequested || !navigator.geolocation) return;
  _locationRequested = true;
  navigator.geolocation.getCurrentPosition(
    (pos) => {
      _cachedLocation = {
        latitude: pos.coords.latitude,
        longitude: pos.coords.longitude,
        accuracy: pos.coords.accuracy ?? undefined,
      };
    },
    () => {
      // Denied or unavailable — leave _cachedLocation null. Not retried:
      // a stalled/dismissed prompt shouldn't reattempt on every message.
    },
    { timeout: 5000 },
  );
}

function _getLocation(): { latitude: number; longitude: number; accuracy?: number } | undefined {
  _requestLocationInBackground();
  return _cachedLocation ?? undefined;
}
import { freshStart, getConversation, getCurrentConversation } from "../api/conversations";
import type { RawMessage, RawContentBlock } from "../api/conversations";
import { toolUseToToolCall, toolCallPending } from "../lib/toolMap";
import { withoutClockLine } from "../features/chat/clockLine";
import { useSessionStore } from "./sessionStore";

function isRawContentBlockArray(
  content: string | RawContentBlock[]
): content is RawContentBlock[] {
  return Array.isArray(content);
}

/** A stored turn is one assistant row per model call, split by tool results; consecutive rows
 * become one message, as a live stream builds it, so one answer carries one "Sazed" label. */
export function rawMessagesToMessages(raw: RawMessage[]): Message[] {
  const result: Message[] = [];
  for (const row of raw) {
    if (row.role === "tool") continue;
    if (row.role === "user") {
      if (typeof row.content === "string") {
        result.push({ role: "user", content: row.content });
      }
      continue;
    }
    if (row.role === "assistant" && isRawContentBlockArray(row.content)) {
      const blocks: MessageBlock[] = [];
      for (const block of row.content) {
        if (block.type === "tool_use" && block.name) {
          blocks.push({
            type: "tool",
            ...toolUseToToolCall({ name: block.name, id: block.id, input: block.input }),
          });
        }
        if (block.type === "text" && block.text) {
          blocks.push({ type: "text", content: block.text });
        }
        if (block.type === "ui_block" && block.component) {
          blocks.push({ type: "ui", component: block.component, props: block.props ?? {} });
        }
      }
      const last = result[result.length - 1];
      if (last?.role === "assistant" && !last.content) last.blocks = [...(last.blocks ?? []), ...blocks];
      else result.push({ role: "assistant", content: "", blocks });
    }
  }
  return result;
}

export const EDIT_TARGET_GONE = "That message changed on the server, so the conversation was refreshed. Try the edit again.";

const LOAD_FAILED = "Couldn't load the conversation.";

interface StreamPlan {
  sentId: string | null;
  editing?: boolean;
}

function sameTextBefore(messages: Message[], from: number, atIndex: number): number {
  const want = withoutClockLine(messages[atIndex].content);
  return messages.slice(from, atIndex).filter((m) => m.role === "user" && withoutClockLine(m.content) === want).length;
}

export function locateEditedRow(rows: Message[], text: string, skip = 0): { row: number; messageIndex: number } | null {
  const want = withoutClockLine(text);
  const users = rows.flatMap((m, i) => (m.role === "user" ? [i] : []));
  let left = skip;
  for (let u = 0; u < users.length; u++) {
    if (withoutClockLine(rows[users[u]].content) !== want) continue;
    if (left-- > 0) continue;
    return { row: users[u], messageIndex: u };
  }
  return null;
}

interface LoadCurrentOptions {
  quiet?: boolean;
}

interface ChatState {
  sessionId: string | null;
  // The session loadSession is fetching. Only the newest request lands; newSession or another
  // load makes an older response stale.
  loadingSessionId: string | null;
  loadingCurrent: boolean;
  messages: Message[];
  earlierCount: number;
  isStreaming: boolean;
  controller: AbortController | null;
  sessionLoadError: string | null;
  send: (text: string) => Promise<void>;
  stop: () => void;
  editMessage: (atIndex: number, newText: string) => Promise<void>;
  newSession: () => void;
  freshStart: () => Promise<void>;
  loadSession: (id: string) => Promise<void>;
  loadCurrent: (options?: LoadCurrentOptions) => Promise<void>;
  dismissSessionLoadError: () => void;
}

export const useChatStore = create<ChatState>((set, get) => {
  async function refreshStretch(id: string) {
    const shown = get().messages;
    let rows: Message[];
    try {
      rows = rawMessagesToMessages((await getConversation(id)).messages);
    } catch {
      return;
    }
    const s = get();
    if (s.messages !== shown || s.sessionId !== id) return;
    set({ messages: [...s.messages.slice(0, s.earlierCount), ...rows] });
  }

  function makeCallbacks(controller: AbortController, plan: StreamPlan): StreamCallbacks {
    const live = () => get().controller === controller;
    let named: string | null = null;
    return {
      onSession: (id) => {
        if (!live()) return;
        named = id;
        set((s) =>
          s.sessionId !== null && s.sessionId !== id
            ? { sessionId: id, earlierCount: Math.max(s.messages.length - 2, 0) }
            : { sessionId: id }
        );
      },

      onToolStart: (name) => {
        if (!live()) return;
        set((s) => {
          const messages = [...s.messages];
          const last = { ...messages[messages.length - 1] };
          const toolBlock: ToolBlock = { type: "tool", ...toolCallPending(name) };
          last.blocks = [...(last.blocks ?? []), toolBlock];
          messages[messages.length - 1] = last;
          return { messages };
        });
      },

      onToolDone: (name, status, error) => {
        if (!live()) return;
        set((s) => {
          const messages = [...s.messages];
          const last = { ...messages[messages.length - 1] };
          let marked = false;
          last.blocks = (last.blocks ?? []).map((b) => {
            if (!marked && b.type === "tool" && b.name === name && !b.done) {
              marked = true;
              return { ...b, done: true, status, error };
            }
            return b;
          });
          messages[messages.length - 1] = last;
          return { messages };
        });
      },

      onText: (delta) => {
        if (!live()) return;
        set((s) => {
          const messages = [...s.messages];
          const last = { ...messages[messages.length - 1] };
          const blocks = [...(last.blocks ?? [])];
          const lastBlock = blocks[blocks.length - 1];
          if (lastBlock?.type === "text") {
            blocks[blocks.length - 1] = { ...lastBlock, content: lastBlock.content + delta };
          } else {
            blocks.push({ type: "text", content: delta });
          }
          last.blocks = blocks;
          messages[messages.length - 1] = last;
          return { messages };
        });
      },

      onUiBlock: ({ component, props }) => {
        if (!live()) return;
        set((s) => {
          const messages = [...s.messages];
          const last = { ...messages[messages.length - 1] };
          const uiBlock: UIBlock = { type: "ui", component, props };
          last.blocks = [...(last.blocks ?? []), uiBlock];
          messages[messages.length - 1] = last;
          return { messages };
        });
      },

      onDone: () => {
        if (!live()) return;
        set({ isStreaming: false, controller: null });
        useSessionStore.getState().loadSessions();
        if (named !== null && named !== plan.sentId) void refreshStretch(named);
      },

      onError: (err) => {
        if (!live()) return;
        set((s) => {
          const messages = [...s.messages];
          messages[messages.length - 1] = {
            role: "assistant",
            content: `${err.message}`,
            isError: true,
          };
          return { messages, isStreaming: false, controller: null, ...(plan.editing ? { sessionLoadError: err.message } : {}) };
        });
        const id = named ?? plan.sentId;
        if (plan.editing && id !== null) void refreshStretch(id);
      },
    };
  }

  return {
    sessionId: null,
    loadingSessionId: null,
    loadingCurrent: false,
    messages: [],
    earlierCount: 0,
    isStreaming: false,
    controller: null,
    sessionLoadError: null,

    send: async (text: string) => {
      const trimmed = text.trim();
      // isStreaming guard prevents a double-click (or a rapid Enter-then-click)
      // from firing two concurrent streams into the same conversation.
      if (!trimmed || get().isStreaming) return;
      const { sessionId } = get();

      const controller = new AbortController();
      set((s) => ({
        messages: [
          ...s.messages,
          { role: "user" as const, content: trimmed },
          { role: "assistant" as const, content: "", blocks: [] },
        ],
        isStreaming: true,
        controller,
        loadingCurrent: false,
      }));

      const location = _getLocation();
      await postMessageStream(
        {
          session_id: sessionId ?? undefined,
          message: trimmed,
          timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
          location,
          device: deviceFor("console"),
        },
        makeCallbacks(controller, { sentId: sessionId }),
        controller.signal,
      );
    },

    stop: () => {
      get().controller?.abort();
    },

    editMessage: async (atIndex: number, newText: string) => {
      const trimmed = newText.trim();
      if (!trimmed || get().isStreaming) return;
      const { sessionId, messages, earlierCount } = get();
      if (!sessionId || atIndex < earlierCount) return;
      const target = messages[atIndex];
      if (target?.role !== "user") return;

      const controller = new AbortController();
      set({ isStreaming: true, controller });
      let rows: Message[];
      try {
        rows = rawMessagesToMessages((await getConversation(sessionId)).messages);
      } catch (err) {
        if (get().controller !== controller) return;
        set({ isStreaming: false, controller: null });
        if (!controller.signal.aborted) set({ sessionLoadError: err instanceof Error ? err.message : LOAD_FAILED });
        return;
      }
      if (get().controller !== controller) return;
      if (controller.signal.aborted) {
        set({ isStreaming: false, controller: null });
        return;
      }

      const synced = [...messages.slice(0, earlierCount), ...rows];
      const found = locateEditedRow(rows, target.content, sameTextBefore(messages, earlierCount, atIndex));
      if (!found) {
        set({ messages: synced, isStreaming: false, controller: null, sessionLoadError: EDIT_TARGET_GONE });
        return;
      }

      set({
        messages: [
          ...synced.slice(0, earlierCount + found.row),
          { role: "user" as const, content: trimmed },
          { role: "assistant" as const, content: "", blocks: [] },
        ],
      });

      const location = _getLocation();
      await postEditMessageStream(
        {
          session_id: sessionId,
          message_index: found.messageIndex,
          message: trimmed,
          timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
          location,
          device: deviceFor("console"),
        },
        makeCallbacks(controller, { sentId: sessionId, editing: true }),
        controller.signal,
      );
    },

    newSession: () => {
      get().controller?.abort();
      set({
        sessionId: null,
        loadingSessionId: null,
        loadingCurrent: false,
        messages: [],
        earlierCount: 0,
        isStreaming: false,
        controller: null,
        sessionLoadError: null,
      });
      useSessionStore.setState({ activeSessionId: null });
    },

    freshStart: async () => {
      try {
        await freshStart(deviceFor("console"));
      } catch (err) {
        set({ sessionLoadError: err instanceof Error ? `Couldn't start fresh: ${err.message}` : "Couldn't start fresh." });
        return;
      }
      get().newSession();
    },

    loadCurrent: async ({ quiet = false }: LoadCurrentOptions = {}) => {
      get().controller?.abort();
      set({ loadingCurrent: true, loadingSessionId: null, isStreaming: false, controller: null });
      try {
        const res = await getCurrentConversation();
        if (!get().loadingCurrent) return;
        const messages = rawMessagesToMessages(res.messages);
        set({
          sessionId: res.session_id,
          loadingCurrent: false,
          messages,
          earlierCount: res.open ? 0 : messages.length,
          sessionLoadError: null,
        });
      } catch (err) {
        if (!get().loadingCurrent) return;
        set({
          sessionId: null,
          loadingCurrent: false,
          messages: [],
          earlierCount: 0,
          ...(quiet ? {} : { sessionLoadError: err instanceof Error ? err.message : LOAD_FAILED }),
        });
      }
    },

    loadSession: async (id: string) => {
      // Abort any in-flight stream from the conversation we're leaving —
      // otherwise its callbacks keep firing after the switch and mutate
      // whatever conversation just loaded (they index off "the last message",
      // which is now a different conversation's last message).
      get().controller?.abort();
      set({ loadingSessionId: id, loadingCurrent: false });
      try {
        const res = await getConversation(id);
        if (get().loadingSessionId !== id) return;
        const messages = rawMessagesToMessages(res.messages);
        // A send may have started a stream during the load; it belongs to the conversation being left.
        get().controller?.abort();
        set({
          sessionId: id,
          loadingSessionId: null,
          messages,
          earlierCount: 0,
          isStreaming: false,
          controller: null,
          sessionLoadError: null,
        });
      } catch (err) {
        if (get().loadingSessionId !== id) return;
        set({
          loadingSessionId: null,
          sessionLoadError:
            err instanceof Error ? err.message : "Couldn't load that conversation.",
        });
      }
    },

    dismissSessionLoadError: () => set({ sessionLoadError: null }),
  };
});
