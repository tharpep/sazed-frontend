import { beforeEach, describe, expect, it, vi } from "vitest";

const api = vi.hoisted(() => ({
  getConversation: vi.fn(),
  getCurrentConversation: vi.fn(),
  freshStart: vi.fn(),
  listConversations: vi.fn(async () => ({ conversations: [] })),
  postMessageStream: vi.fn(),
  postEditMessageStream: vi.fn(),
}));

vi.mock("@/api/conversations", () => ({
  getConversation: api.getConversation,
  getCurrentConversation: api.getCurrentConversation,
  freshStart: api.freshStart,
  listConversations: api.listConversations,
}));
vi.mock("@/api/chat", () => ({ postMessageStream: api.postMessageStream, postEditMessageStream: api.postEditMessageStream }));

import { useChatStore } from "@/store/chatStore";
import { useNavStore } from "@/store/navStore";
import { askFromHome } from "./homeNav";

const initial = useChatStore.getState();

beforeEach(() => {
  vi.clearAllMocks();
  api.postMessageStream.mockImplementation(() => new Promise(() => undefined));
  useChatStore.setState(initial, true);
  useNavStore.setState({ hub: "home", open: {}, read: {}, recent: [] });
});

describe("askFromHome", () => {
  it("sends into the main conversation's current stretch without a fresh start", async () => {
    api.getCurrentConversation.mockResolvedValue({
      session_id: "s1",
      open: true,
      started_at: null,
      messages: [{ role: "user", content: "earlier today", timestamp: "" }],
    });
    void askFromHome("what's next?");
    await vi.waitFor(() => expect(api.postMessageStream).toHaveBeenCalled());
    expect(api.freshStart).not.toHaveBeenCalled();
    expect(api.postMessageStream.mock.calls[0][0]).toMatchObject({ session_id: "s1", message: "what's next?" });
    expect(useChatStore.getState().messages.map((m) => m.content)).toEqual(["earlier today", "what's next?", ""]);
    expect(useNavStore.getState().hub).toBe("chat");
  });

  it("never lands in a session opened elsewhere, such as an automation run's", async () => {
    useChatStore.setState({ sessionId: "automation-run", messages: [{ role: "user", content: "run output" }] });
    api.getCurrentConversation.mockRejectedValue(new Error("offline"));
    void askFromHome("hello");
    await vi.waitFor(() => expect(api.postMessageStream).toHaveBeenCalled());
    expect(api.postMessageStream.mock.calls[0][0].session_id).toBeUndefined();
  });
});
