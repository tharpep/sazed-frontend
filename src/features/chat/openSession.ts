import { backInHistory, withoutEntry } from "@/nav/history";
import type { PaletteItem } from "@/nav/paletteSources";
import { useChatStore } from "@/store/chatStore";
import { useNavStore } from "@/store/navStore";
import { useSessionStore } from "@/store/sessionStore";

/** Writes the open conversation without navigating: navStore.openItem would also switch to Chat,
 * add the conversation to Recent and add a browser history entry. */
function setOpenSession(id: string | null) {
  if (useNavStore.getState().open["chat:conversation"]?.id === (id ?? undefined)) return;
  const open = { ...useNavStore.getState().open };
  if (id) open["chat:conversation"] = { kind: "session", id };
  else delete open["chat:conversation"];
  withoutEntry(() => useNavStore.setState({ open }));
}

/** The conversation Chat shows, or is about to show once its load lands. */
function shownSession(): string | null {
  const chat = useChatStore.getState();
  return chat.loadingSessionId ?? chat.sessionId;
}

/** Opens a conversation in Chat, from anywhere. */
export function openSession(id: string) {
  useSessionStore.getState().selectSession(id);
}

/** Chat's own Back from a conversation to the list. */
export function backToChats() {
  backInHistory(() => useNavStore.getState().go("chat", "list"));
}

export function startFresh() {
  useNavStore.getState().go("chat", "conversation");
  return useChatStore.getState().freshStart();
}

export async function openMainConversation() {
  useNavStore.getState().go("chat", "conversation");
  if (useChatStore.getState().isStreaming) return;
  await useChatStore.getState().loadCurrent();
}

export function startSessionSync(): () => void {
  // The slot can be left over from before a layout switch; loading it could abort a live stream.
  setOpenSession(shownSession());
  const start = useChatStore.getState();
  if (!shownSession() && !start.loadingCurrent && start.messages.length === 0) void start.loadCurrent({ quiet: true });
  let namedDuringLoad: string | null = null;

  const offNav = useNavStore.subscribe((s, prev) => {
    const id = s.open["chat:conversation"]?.id;
    if (id === prev.open["chat:conversation"]?.id) return;
    if (!id) {
      namedDuringLoad = null;
      setOpenSession(shownSession());
      return;
    }
    useSessionStore.setState({ activeSessionId: id });
    const chat = useChatStore.getState();
    if (chat.loadingCurrent) {
      namedDuringLoad = id;
      return;
    }
    if (id === chat.loadingSessionId) return;
    // Picking the conversation already on screen while another loads cancels that load.
    if (id === chat.sessionId) {
      if (chat.loadingSessionId) useChatStore.setState({ loadingSessionId: null });
      return;
    }
    void chat.loadSession(id);
  });
  const offChat = useChatStore.subscribe((s, prev) => {
    if (prev.loadingCurrent && !s.loadingCurrent && namedDuringLoad !== null) {
      const named = namedDuringLoad;
      namedDuringLoad = null;
      if (s.sessionId !== null && named !== s.sessionId && named !== s.loadingSessionId) void s.loadSession(named);
    }
    if (s.loadingCurrent !== prev.loadingCurrent || s.sessionId !== prev.sessionId || s.loadingSessionId !== prev.loadingSessionId) setOpenSession(shownSession());
  });
  return () => {
    offNav();
    offChat();
  };
}

/** True while Chat names a conversation whose transcript has not landed yet. */
export function useChatLoading(): boolean {
  return useChatStore((s) => s.loadingSessionId !== null || s.loadingCurrent);
}

/** The open conversation's title for the shell: "New chat" with none open, undefined until the
 * session list has loaded. */
export function useOpenChatTitle(): string | undefined {
  const openId = useNavStore((s) => s.open["chat:conversation"]?.id);
  return useSessionStore((s) => (openId ? s.sessions.find((x) => x.id === openId)?.title : "New chat"));
}

/** Conversation titles for the command palette, from the same list the Chats page shows. */
export async function conversationItems(): Promise<PaletteItem[]> {
  await useSessionStore.getState().loadSessions();
  return useSessionStore.getState().sessions.map((s) => ({
    ref: { kind: "session", id: s.id },
    label: s.title,
    hint: `Conversation · ${s.time}`,
  }));
}
