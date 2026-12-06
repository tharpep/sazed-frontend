import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { GetConversationResponse } from "@/api/conversations";

const api = vi.hoisted(() => ({
  getConversation: vi.fn(),
  getCurrentConversation: vi.fn(),
  freshStart: vi.fn(),
  listConversations: vi.fn(async () => ({ conversations: [] })),
}));

vi.mock("@/api/conversations", () => api);

import { useChatStore } from "@/store/chatStore";
import { useNavStore } from "@/store/navStore";
import { useSessionStore, type ChatSession } from "@/store/sessionStore";
import { conversationItems, openMainConversation, openSession, startFresh, startSessionSync } from "./openSession";

const chatInitial = useChatStore.getState();
const sessionInitial = useSessionStore.getState();

function session(id: string, title: string): ChatSession {
  return { id, title, time: "3:02 PM", shortTime: "3:02 PM", dateGroup: "Today" };
}

function conversation(id: string): GetConversationResponse {
  return { session_id: id, message_count: 1, messages: [{ role: "user", content: `from ${id}`, timestamp: "" }] };
}

function deferred<T>() {
  let resolve!: (v: T) => void;
  const promise = new Promise<T>((res) => {
    resolve = res;
  });
  return { promise, resolve };
}

const openChat = () => useNavStore.getState().open["chat:conversation"]?.id;

let stop: () => void;

const noStretch = { session_id: null, open: false, started_at: null, messages: [] };

beforeEach(async () => {
  api.getConversation.mockReset();
  api.getConversation.mockImplementation(async (id: string) => conversation(id));
  api.getCurrentConversation.mockReset();
  api.getCurrentConversation.mockResolvedValue(noStretch);
  api.freshStart.mockReset();
  api.freshStart.mockResolvedValue(undefined);
  useChatStore.setState(chatInitial, true);
  useSessionStore.setState(sessionInitial, true);
  useNavStore.setState({ hub: "home", open: {}, read: {}, recent: [] });
  stop = startSessionSync();
  await vi.waitFor(() => expect(useChatStore.getState().loadingCurrent).toBe(false));
});

afterEach(() => stop());

describe("the open conversation in the hub shell", () => {
  it("opens a session in Chat and loads it once", async () => {
    openSession("a");
    const nav = useNavStore.getState();
    expect(nav.hub).toBe("chat");
    expect(nav.view.chat).toBe("conversation");
    expect(openChat()).toBe("a");
    expect(nav.recent[0]).toEqual({ kind: "session", id: "a" });
    expect(useChatStore.getState().loadingSessionId).toBe("a");
    await vi.waitFor(() => expect(useChatStore.getState().sessionId).toBe("a"));
    expect(api.getConversation).toHaveBeenCalledTimes(1);
    expect(useSessionStore.getState().activeSessionId).toBe("a");
  });

  it("loads a session the palette opened through navStore alone", async () => {
    useNavStore.getState().openItem({ kind: "session", id: "b" });
    await vi.waitFor(() => expect(useChatStore.getState().sessionId).toBe("b"));
  });

  it("does not reload the conversation already on screen", () => {
    useChatStore.setState({ sessionId: "a" });
    useNavStore.getState().openItem({ kind: "session", id: "a" });
    expect(api.getConversation).not.toHaveBeenCalled();
  });

  it("cancels a pending load when the conversation on screen is picked again", async () => {
    useChatStore.setState({ sessionId: "a" });
    const b = deferred<GetConversationResponse>();
    api.getConversation.mockReturnValue(b.promise);
    openSession("b");
    openSession("a");
    expect(useChatStore.getState().loadingSessionId).toBeNull();
    b.resolve(conversation("b"));
    await b.promise;
    await Promise.resolve();
    expect(useChatStore.getState().sessionId).toBe("a");
    expect(openChat()).toBe("a");
  });

  it("names a new chat's session once its reply arrives, without navigating", () => {
    useNavStore.setState({ hub: "work" });
    useChatStore.setState({ sessionId: "new" });
    expect(openChat()).toBe("new");
    expect(useNavStore.getState().hub).toBe("work");
    expect(useNavStore.getState().recent).toEqual([]);
  });

  it("names the previous conversation again when a load fails", async () => {
    useChatStore.setState({ sessionId: "a" });
    api.getConversation.mockRejectedValue(new Error("gone"));
    openSession("b");
    expect(openChat()).toBe("b");
    await vi.waitFor(() => expect(openChat()).toBe("a"));
    expect(useChatStore.getState().sessionId).toBe("a");
  });

  it("follows the chat store when navStore's items are cleared", () => {
    useChatStore.setState({ sessionId: "a" });
    expect(openChat()).toBe("a");
    useNavStore.getState().clearItems();
    expect(openChat()).toBe("a");
  });

  it("closes the stretch through the route on a Fresh start, then clears the open session", async () => {
    useChatStore.setState({ sessionId: "a", messages: [{ role: "user", content: "hi" }] });
    await startFresh();
    expect(api.freshStart).toHaveBeenCalledWith(expect.stringMatching(/^console:.+/));
    const nav = useNavStore.getState();
    expect(openChat()).toBeUndefined();
    expect(nav.hub).toBe("chat");
    expect(nav.view.chat).toBe("conversation");
    expect(useChatStore.getState().sessionId).toBeNull();
    expect(useChatStore.getState().messages).toEqual([]);
  });

  it("keeps the conversation on screen when the Fresh start route fails", async () => {
    useChatStore.setState({ sessionId: "a", messages: [{ role: "user", content: "hi" }] });
    api.freshStart.mockRejectedValue(new Error("offline"));
    await startFresh();
    expect(useChatStore.getState().sessionId).toBe("a");
    expect(useChatStore.getState().sessionLoadError).toMatch(/offline/);
  });
});

describe("openMainConversation", () => {
  it("leaves a streaming reply running and opens Chat on it", async () => {
    const controller = new AbortController();
    useChatStore.setState({ sessionId: "s1", isStreaming: true, controller });
    api.getCurrentConversation.mockClear();
    await openMainConversation();
    expect(controller.signal.aborted).toBe(false);
    expect(api.getCurrentConversation).not.toHaveBeenCalled();
    expect(useNavStore.getState().view.chat).toBe("conversation");
  });
});

describe("startSessionSync on start", () => {
  it("opens Chat on the main conversation's current stretch", async () => {
    stop();
    useChatStore.setState(chatInitial, true);
    api.getCurrentConversation.mockResolvedValue({ ...noStretch, session_id: "s1", open: true, messages: conversation("s1").messages });
    stop = startSessionSync();
    await vi.waitFor(() => expect(useChatStore.getState().sessionId).toBe("s1"));
    expect(openChat()).toBe("s1");
    expect(useChatStore.getState().messages).toEqual([{ role: "user", content: "from s1" }]);
    expect(api.getConversation).not.toHaveBeenCalled();
  });

  function restoreDuringStartupLoad(restoredId: string) {
    stop();
    useChatStore.setState(chatInitial, true);
    const current = deferred<unknown>();
    api.getCurrentConversation.mockReturnValue(current.promise);
    stop = startSessionSync();
    useNavStore.setState({ open: { "chat:conversation": { kind: "session", id: restoredId } } });
    current.resolve({ ...noStretch, session_id: "s-closed", open: false, messages: conversation("s-closed").messages });
  }

  it("keeps the current stretch's state when a reload restores its id while the startup load runs", async () => {
    restoreDuringStartupLoad("s-closed");
    await vi.waitFor(() => expect(useChatStore.getState().sessionId).toBe("s-closed"));
    await Promise.resolve();
    expect(useChatStore.getState().earlierCount).toBe(1);
    expect(api.getConversation).not.toHaveBeenCalled();
    expect(openChat()).toBe("s-closed");
  });

  it("still loads another session a reload restores while the startup load runs", async () => {
    restoreDuringStartupLoad("old-chat");
    await vi.waitFor(() => expect(useChatStore.getState().sessionId).toBe("old-chat"));
    expect(useChatStore.getState().earlierCount).toBe(0);
    expect(useChatStore.getState().messages).toEqual([{ role: "user", content: "from old-chat" }]);
    expect(openChat()).toBe("old-chat");
  });

  it("holds a restored id for the startup load a remounted sync did not start itself", async () => {
    stop();
    useChatStore.setState(chatInitial, true);
    const current = deferred<unknown>();
    api.getCurrentConversation.mockClear();
    api.getCurrentConversation.mockReturnValue(current.promise);
    stop = startSessionSync();
    stop();
    stop = startSessionSync();
    useNavStore.setState({ open: { "chat:conversation": { kind: "session", id: "s-closed" } } });
    current.resolve({ ...noStretch, session_id: "s-closed", open: false, messages: conversation("s-closed").messages });
    await vi.waitFor(() => expect(useChatStore.getState().sessionId).toBe("s-closed"));
    await Promise.resolve();
    expect(api.getConversation).not.toHaveBeenCalled();
    expect(useChatStore.getState().earlierCount).toBe(1);
    expect(api.getCurrentConversation).toHaveBeenCalledTimes(1);
  });

  it("drops a row picked during the startup load once a Fresh start ends that load", async () => {
    stop();
    useChatStore.setState(chatInitial, true);
    const current = deferred<unknown>();
    api.getCurrentConversation.mockReturnValue(current.promise);
    stop = startSessionSync();
    openSession("old-chat");
    await startFresh();
    current.resolve({ ...noStretch, session_id: "s-closed", open: false, messages: conversation("s-closed").messages });
    await current.promise;
    await new Promise((r) => setTimeout(r, 0));
    expect(api.getConversation).not.toHaveBeenCalled();
    expect(useChatStore.getState()).toMatchObject({ sessionId: null, messages: [], loadingSessionId: null });
    expect(openChat()).toBeUndefined();
  });

  it("fails quietly offline, with no error notice on whatever hub is open", async () => {
    stop();
    useChatStore.setState(chatInitial, true);
    api.getCurrentConversation.mockRejectedValue(new Error("offline"));
    stop = startSessionSync();
    await vi.waitFor(() => expect(useChatStore.getState().loadingCurrent).toBe(false));
    expect(useChatStore.getState().sessionLoadError).toBeNull();
  });

  it("writes the chat store's session into open.chat instead of loading a stale one", () => {
    stop();
    useChatStore.setState({ sessionId: "live" });
    useNavStore.setState({ open: { "chat:conversation": { kind: "session", id: "stale" } } });
    stop = startSessionSync();
    expect(openChat()).toBe("live");
    expect(api.getConversation).not.toHaveBeenCalled();
  });
});

describe("conversationItems", () => {
  beforeEach(() => {
    useSessionStore.setState({ loadSessions: vi.fn(async () => undefined), sessions: [session("a", "Seerr request")] });
  });

  it("offers each conversation title as a session item", async () => {
    expect(await conversationItems()).toEqual([
      { ref: { kind: "session", id: "a" }, label: "Seerr request", hint: "Conversation · 3:02 PM" },
    ]);
  });

});
