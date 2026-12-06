import { beforeEach, describe, expect, it, vi } from "vitest";

import type { StreamCallbacks } from "@/api/chat";
import type { GetConversationResponse, RawMessage } from "@/api/conversations";
import { withoutClockLine } from "@/features/chat/clockLine";
import type { Message } from "@/mock/data";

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

import { EDIT_TARGET_GONE, locateEditedRow, rawMessagesToMessages, useChatStore } from "./chatStore";

function deferred<T>() {
  let resolve!: (v: T) => void;
  let reject!: (e: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

function conversation(id: string): GetConversationResponse {
  return { session_id: id, message_count: 1, messages: [{ role: "user", content: `from ${id}`, timestamp: "" }] };
}

interface Stream {
  callbacks: StreamCallbacks;
  signal: AbortSignal;
}

let streams: Stream[];
const initial = useChatStore.getState();

beforeEach(() => {
  streams = [];
  api.getConversation.mockReset();
  api.postMessageStream.mockReset();
  api.postMessageStream.mockImplementation((_body: unknown, callbacks: StreamCallbacks, signal: AbortSignal) => {
    streams.push({ callbacks, signal });
    return new Promise(() => undefined);
  });
  useChatStore.setState(initial, true);
});

describe("loadSession", () => {
  it("ignores a response that a newer load has superseded", async () => {
    const a = deferred<GetConversationResponse>();
    const b = deferred<GetConversationResponse>();
    api.getConversation.mockImplementation((id: string) => (id === "a" ? a.promise : b.promise));
    const loadA = useChatStore.getState().loadSession("a");
    const loadB = useChatStore.getState().loadSession("b");
    b.resolve(conversation("b"));
    await loadB;
    a.resolve(conversation("a"));
    await loadA;
    const s = useChatStore.getState();
    expect(s.sessionId).toBe("b");
    expect(s.messages).toEqual([{ role: "user", content: "from b" }]);
    expect(s.loadingSessionId).toBeNull();
  });

  it("drops a pending load when a new chat starts", async () => {
    const a = deferred<GetConversationResponse>();
    api.getConversation.mockReturnValue(a.promise);
    const load = useChatStore.getState().loadSession("a");
    useChatStore.getState().newSession();
    a.resolve(conversation("a"));
    await load;
    expect(useChatStore.getState().sessionId).toBeNull();
    expect(useChatStore.getState().messages).toEqual([]);
  });

  it("ignores a stale failure", async () => {
    const a = deferred<GetConversationResponse>();
    api.getConversation.mockImplementation((id: string) => (id === "a" ? a.promise : Promise.resolve(conversation("b"))));
    const loadA = useChatStore.getState().loadSession("a");
    await useChatStore.getState().loadSession("b");
    a.reject(new Error("gone"));
    await loadA;
    expect(useChatStore.getState().sessionLoadError).toBeNull();
    expect(useChatStore.getState().sessionId).toBe("b");
  });

  it("aborts a running stream and ignores its late events", async () => {
    useChatStore.setState({ sessionId: "a" });
    void useChatStore.getState().send("hello");
    const [stream] = streams;
    api.getConversation.mockResolvedValue(conversation("b"));
    await useChatStore.getState().loadSession("b");
    expect(stream.signal.aborted).toBe(true);
    stream.callbacks.onText("late");
    stream.callbacks.onSession("a");
    stream.callbacks.onDone();
    const s = useChatStore.getState();
    expect(s.sessionId).toBe("b");
    expect(s.messages).toEqual([{ role: "user", content: "from b" }]);
    expect(s.isStreaming).toBe(false);
  });

  it("aborts a stream a send started during the load, when the load lands", async () => {
    useChatStore.setState({ sessionId: "a" });
    const b = deferred<GetConversationResponse>();
    api.getConversation.mockReturnValue(b.promise);
    const load = useChatStore.getState().loadSession("b");
    void useChatStore.getState().send("too soon");
    const [stream] = streams;
    b.resolve(conversation("b"));
    await load;
    expect(stream.signal.aborted).toBe(true);
    stream.callbacks.onText("reply meant for a");
    expect(useChatStore.getState().messages).toEqual([{ role: "user", content: "from b" }]);
    expect(useChatStore.getState().controller).toBeNull();
  });
});

describe("the device a request names", () => {
  it("is this browser's console, the same on a send and on an edit", async () => {
    void useChatStore.getState().send("hello");
    const [[sent]] = api.postMessageStream.mock.calls;
    expect(sent.device).toMatch(/^console:.+/);

    api.postEditMessageStream.mockReset();
    api.postEditMessageStream.mockImplementation(() => new Promise(() => undefined));
    api.getConversation.mockResolvedValue({ session_id: "a", message_count: 1, messages: [row("user", "hello")] });
    useChatStore.setState({ sessionId: "a", isStreaming: false, messages: [{ role: "user", content: "hello" }] });
    void useChatStore.getState().editMessage(0, "hello again");
    await vi.waitFor(() => expect(api.postEditMessageStream).toHaveBeenCalled());
    const [[edited]] = api.postEditMessageStream.mock.calls;
    expect(edited.device).toBe(sent.device);
  });
});

const stretch = (id: string, open: boolean) => ({
  session_id: id,
  open,
  started_at: "2026-12-05T08:00:00Z",
  messages: [
    { role: "user", content: `asked in ${id}`, timestamp: "" },
    { role: "assistant", content: [{ type: "text", text: "answered" }], timestamp: "" },
  ],
});

describe("loadCurrent", () => {
  it("shows an open stretch with nothing earlier", async () => {
    api.getCurrentConversation.mockResolvedValue(stretch("s1", true));
    await useChatStore.getState().loadCurrent();
    const s = useChatStore.getState();
    expect(s.sessionId).toBe("s1");
    expect(s.messages).toHaveLength(2);
    expect(s.earlierCount).toBe(0);
  });

  it("puts a stretch that is no longer open above the Earlier divider", async () => {
    api.getCurrentConversation.mockResolvedValue(stretch("s1", false));
    await useChatStore.getState().loadCurrent();
    expect(useChatStore.getState().earlierCount).toBe(2);
  });

  it("never overwrites a send that started while it loaded", async () => {
    const current = deferred<ReturnType<typeof stretch>>();
    api.getCurrentConversation.mockReturnValue(current.promise);
    const load = useChatStore.getState().loadCurrent();
    void useChatStore.getState().send("quick");
    current.resolve(stretch("s1", true));
    await load;
    expect(useChatStore.getState().messages.map((m) => m.content)).toEqual(["quick", ""]);
  });
});

describe("following the stretch the server names", () => {
  it("binds to the new stretch and keeps what was on screen as earlier", async () => {
    api.getCurrentConversation.mockResolvedValue(stretch("s1", true));
    await useChatStore.getState().loadCurrent();
    void useChatStore.getState().send("after the gap");
    const [[sent]] = api.postMessageStream.mock.calls;
    expect(sent.session_id).toBe("s1");
    streams[0].callbacks.onSession("s2");
    const s = useChatStore.getState();
    expect(s.sessionId).toBe("s2");
    expect(s.earlierCount).toBe(2);
    expect(s.messages[2]).toEqual({ role: "user", content: "after the gap" });
  });

  it("changes nothing when the reply names the stretch that was sent", async () => {
    api.getCurrentConversation.mockResolvedValue(stretch("s1", true));
    await useChatStore.getState().loadCurrent();
    void useChatStore.getState().send("same stretch");
    streams[0].callbacks.onSession("s1");
    expect(useChatStore.getState().earlierCount).toBe(0);
  });

  it("sends no session id from a blank screen and takes the one the reply names", () => {
    void useChatStore.getState().send("first");
    expect(api.postMessageStream.mock.calls[0][0].session_id).toBeUndefined();
    streams[0].callbacks.onSession("s1");
    expect(useChatStore.getState()).toMatchObject({ sessionId: "s1", earlierCount: 0 });
  });
});

function row(role: "user" | "assistant", text: string): RawMessage {
  return role === "user"
    ? { role, content: `[Saturday, December 05, 2026 09:00 AM UTC]\n${text}`, timestamp: "" }
    : { role, content: [{ type: "text", text }], timestamp: "" };
}

function stored(id: string, rows: RawMessage[]): GetConversationResponse {
  return { session_id: id, message_count: rows.length, messages: rows };
}

describe("a reply the server ran in another stretch", () => {
  it("shows that stretch's real rows below the divider once the reply ends, and edits by the server's index", async () => {
    api.getConversation.mockResolvedValue(stored("s1", [row("user", "yesterday"), row("assistant", "ok")]));
    await useChatStore.getState().loadSession("s1");
    void useChatStore.getState().send("hi");
    const [stream] = streams;
    stream.callbacks.onSession("s2");
    stream.callbacks.onText("hello");
    const s2 = [row("user", "at nine"), row("assistant", "morning"), row("user", "hi"), row("assistant", "hello")];
    api.getConversation.mockResolvedValue(stored("s2", s2));
    stream.callbacks.onDone();
    await vi.waitFor(() => expect(useChatStore.getState().messages).toHaveLength(6));
    const s = useChatStore.getState();
    expect(s.earlierCount).toBe(2);
    expect(s.messages.slice(2).map((m) => (m.role === "user" ? m.content : m.blocks?.[0]))).toEqual([
      "[Saturday, December 05, 2026 09:00 AM UTC]\nat nine",
      { type: "text", content: "morning" },
      "[Saturday, December 05, 2026 09:00 AM UTC]\nhi",
      { type: "text", content: "hello" },
    ]);

    api.postEditMessageStream.mockReset();
    api.postEditMessageStream.mockImplementation(() => new Promise(() => undefined));
    void useChatStore.getState().editMessage(4, "hi there");
    await vi.waitFor(() => expect(api.postEditMessageStream).toHaveBeenCalled());
    expect(api.postEditMessageStream.mock.calls[0][0]).toMatchObject({ session_id: "s2", message_index: 1 });
  });
});

describe("editing", () => {
  beforeEach(() => {
    api.postEditMessageStream.mockReset();
    api.postEditMessageStream.mockImplementation((_body: unknown, callbacks: StreamCallbacks, signal: AbortSignal) => {
      streams.push({ callbacks, signal });
      return new Promise(() => undefined);
    });
  });

  const edit = async (atIndex: number, text: string) => {
    void useChatStore.getState().editMessage(atIndex, text);
    await vi.waitFor(() => expect(api.postEditMessageStream).toHaveBeenCalled());
  };

  it("refuses a message above the Earlier divider", async () => {
    useChatStore.setState({ sessionId: "s2", earlierCount: 2, messages: [{ role: "user", content: "old" }, { role: "assistant", content: "a" }] });
    await useChatStore.getState().editMessage(0, "changed");
    expect(api.getConversation).not.toHaveBeenCalled();
    expect(api.postEditMessageStream).not.toHaveBeenCalled();
  });

  it("names a row by the stretch's stored rows, counting a turn another device added", async () => {
    useChatStore.setState({
      sessionId: "s1",
      messages: [
        { role: "user", content: "at ten" },
        { role: "assistant", content: "a" },
        { role: "user", content: "at ten past" },
        { role: "assistant", content: "b" },
      ],
    });
    api.getConversation.mockResolvedValue(
      stored("s1", [row("user", "at ten"), row("assistant", "a"), row("user", "spoken at five past"), row("assistant", "c"), row("user", "at ten past"), row("assistant", "b")])
    );
    await edit(2, "at quarter past");
    expect(api.postEditMessageStream.mock.calls[0][0]).toMatchObject({ session_id: "s1", message_index: 2 });
    expect(useChatStore.getState().messages.map((m) => m.content)).toEqual([
      "[Saturday, December 05, 2026 09:00 AM UTC]\nat ten",
      "",
      "[Saturday, December 05, 2026 09:00 AM UTC]\nspoken at five past",
      "",
      "at quarter past",
      "",
    ]);
  });

  it("picks the right one of two rows with the same text", async () => {
    useChatStore.setState({
      sessionId: "s1",
      messages: [
        { role: "user", content: "again" },
        { role: "assistant", content: "a" },
        { role: "user", content: "again" },
        { role: "assistant", content: "b" },
      ],
    });
    api.getConversation.mockResolvedValue(stored("s1", [row("user", "again"), row("assistant", "a"), row("user", "again"), row("assistant", "b")]));
    await edit(0, "first");
    expect(api.postEditMessageStream.mock.calls[0][0]).toMatchObject({ message_index: 0 });
  });

  it("sends nothing when the row is gone from the server, and shows the stretch as stored", async () => {
    useChatStore.setState({ sessionId: "s1", messages: [{ role: "user", content: "vanished" }, { role: "assistant", content: "a" }] });
    api.getConversation.mockResolvedValue(stored("s1", [row("user", "something else"), row("assistant", "b")]));
    await useChatStore.getState().editMessage(0, "changed");
    expect(api.postEditMessageStream).not.toHaveBeenCalled();
    const s = useChatStore.getState();
    expect(s.sessionLoadError).toBe(EDIT_TARGET_GONE);
    expect(s.isStreaming).toBe(false);
    expect(s.messages[0].content).toContain("something else");
  });

  const shown = (): Message[] => [
    { role: "user", content: "one" },
    { role: "assistant", content: "a" },
    { role: "user", content: "two" },
    { role: "assistant", content: "b" },
  ];

  function onClosedStretch() {
    useChatStore.setState({ sessionId: "s1", messages: shown() });
    api.getConversation.mockResolvedValue(stored("s1", [row("user", "one"), row("assistant", "a"), row("user", "two"), row("assistant", "b")]));
  }

  it("shows the server's words and reloads the untouched rows when the edit is refused", async () => {
    onClosedStretch();
    await edit(0, "uno");
    streams[0].callbacks.onError(new Error("This part of the conversation is closed."));
    expect(useChatStore.getState()).toMatchObject({ sessionLoadError: "This part of the conversation is closed.", isStreaming: false });
    await vi.waitFor(() => expect(useChatStore.getState().messages.map((m) => withoutClockLine(m.content))).toEqual(["one", "", "two", ""]));
    expect(useChatStore.getState().messages.some((m) => m.isError)).toBe(false);
  });

  it("shows what the server kept when an edit fails before its session event after truncating", async () => {
    onClosedStretch();
    await edit(2, "dos");
    api.getConversation.mockResolvedValue(stored("s1", [row("user", "one"), row("assistant", "a"), row("user", "dos")]));
    streams[0].callbacks.onError(new Error("Stream ended unexpectedly"));
    expect(useChatStore.getState().sessionLoadError).toBe("Stream ended unexpectedly");
    await vi.waitFor(() => expect(useChatStore.getState().messages.map((m) => withoutClockLine(m.content))).toEqual(["one", "", "dos"]));
  });

  it("reloads the stretch the reply named when the edit fails after its session event", async () => {
    onClosedStretch();
    await edit(2, "dos");
    streams[0].callbacks.onSession("s1");
    streams[0].callbacks.onText("partial");
    api.getConversation.mockResolvedValue(stored("s1", [row("user", "one"), row("assistant", "a"), row("user", "dos"), row("assistant", "partial")]));
    streams[0].callbacks.onError(new Error("Stream ended unexpectedly"));
    await vi.waitFor(() => expect(useChatStore.getState().messages.map((m) => withoutClockLine(m.content))).toEqual(["one", "", "dos", ""]));
    expect(api.getConversation).toHaveBeenLastCalledWith("s1");
  });

  it("names the edited row by its place in the open stretch when another device repeated its words", async () => {
    useChatStore.setState({
      sessionId: "s1",
      messages: [
        { role: "user", content: "no" },
        { role: "assistant", content: "a" },
        { role: "user", content: "yes" },
        { role: "assistant", content: "b" },
      ],
    });
    api.getConversation.mockResolvedValue(
      stored("s1", [row("user", "no"), row("assistant", "a"), row("user", "yes"), row("assistant", "b"), row("user", "yes"), row("assistant", "c")])
    );
    await edit(2, "yes please");
    expect(api.postEditMessageStream.mock.calls[0][0]).toMatchObject({ message_index: 1 });
  });

  it("leaves the rows alone and sends nothing when Stop lands during the edit's fetch", async () => {
    onClosedStretch();
    const fetched = deferred<GetConversationResponse>();
    api.getConversation.mockReturnValue(fetched.promise);
    const editing = useChatStore.getState().editMessage(0, "uno");
    useChatStore.getState().stop();
    fetched.resolve(stored("s1", [row("user", "one"), row("assistant", "a"), row("user", "two"), row("assistant", "b")]));
    await editing;
    const s = useChatStore.getState();
    expect(api.postEditMessageStream).not.toHaveBeenCalled();
    expect(s.messages).toEqual(shown());
    expect(s).toMatchObject({ isStreaming: false, controller: null, sessionLoadError: null });
  });
});

describe("locateEditedRow with a location in the clock line", () => {
  it("finds a row stored behind a clock line that carries lat and lng", () => {
    const rows = rawMessagesToMessages([
      { role: "user", content: "[Saturday, December 05, 2026 10:10 AM Europe/London | lat 51.5074, lng -0.1278]\nhi", timestamp: "" },
    ]);
    expect(locateEditedRow(rows, "hi")).toEqual({ row: 0, messageIndex: 0 });
  });
});

describe("locateEditedRow", () => {
  it("ignores the clock line Sazed stores in front of a message", () => {
    expect(locateEditedRow(rawMessagesToMessages([row("user", "hi")]), "hi")).toEqual({ row: 0, messageIndex: 0 });
  });
});

describe("loadCurrent's quiet mode", () => {
  it("fails without the error notice", async () => {
    api.getCurrentConversation.mockRejectedValue(new Error("offline"));
    await useChatStore.getState().loadCurrent({ quiet: true });
    expect(useChatStore.getState()).toMatchObject({ sessionLoadError: null, messages: [], sessionId: null });
  });

  it("shows the error when the conversation was opened on purpose", async () => {
    api.getCurrentConversation.mockRejectedValue(new Error("offline"));
    await useChatStore.getState().loadCurrent();
    expect(useChatStore.getState().sessionLoadError).toBe("offline");
  });
});

describe("freshStart", () => {
  it("calls the route with this console's device, then clears", async () => {
    api.freshStart.mockResolvedValue(undefined);
    useChatStore.setState({ sessionId: "s1", earlierCount: 1, messages: [{ role: "user", content: "hi" }] });
    await useChatStore.getState().freshStart();
    expect(api.freshStart).toHaveBeenCalledWith(expect.stringMatching(/^console:.+/));
    expect(useChatStore.getState()).toMatchObject({ sessionId: null, earlierCount: 0, messages: [] });
  });
});

describe("rawMessagesToMessages", () => {
  it("makes one answer of the assistant rows a tool call splits", () => {
    const messages = rawMessagesToMessages([
      { role: "user", content: "what's on my board?", timestamp: "" },
      {
        role: "assistant",
        content: [
          { type: "tool_use", id: "t1", name: "board_command", input: {} },
          { type: "ui_block", component: "NeedsYouWidget", props: {} },
        ],
        timestamp: "",
      },
      { role: "user", content: [{ type: "tool_result", tool_use_id: "t1", content: "{}" }], timestamp: "" },
      { role: "assistant", content: [{ type: "text", text: "One item waits on you." }], timestamp: "" },
      { role: "user", content: "thanks", timestamp: "" },
      { role: "assistant", content: [{ type: "text", text: "Any time." }], timestamp: "" },
    ]);
    expect(messages.map((m) => m.role)).toEqual(["user", "assistant", "user", "assistant"]);
    expect(messages[1].blocks?.map((b) => b.type)).toEqual(["tool", "ui", "text"]);
  });
});
