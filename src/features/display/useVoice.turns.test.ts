// @vitest-environment happy-dom
import { createElement } from "react";
import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { StreamCallbacks } from "@/api/chat";

const micVadNew = vi.hoisted(() => vi.fn());
vi.mock("@ricky0123/vad-web", () => ({ MicVAD: { new: micVadNew } }));
vi.mock("@/api/audio", () => ({
  fetchVoices: () => Promise.reject(new Error("offline")),
  fetchSpeechAudio: vi.fn(),
  transcribeAudio: vi.fn(),
  postVoiceTurn: () => Promise.resolve(),
}));
const stream = vi.hoisted(() => vi.fn());
vi.mock("@/api/chat", () => ({ postMessageStream: stream }));
const getConversation = vi.hoisted(() => vi.fn());
vi.mock("@/api/conversations", () => ({ getConversation }));

import { useVoice } from "./useVoice";

let voice: ReturnType<typeof useVoice>;

function Probe() {
  voice = useVoice({ kiosk: true });
  return null;
}

async function mount() {
  const root = createRoot(document.createElement("div"));
  await act(async () => root.render(createElement(Probe)));
  return root;
}

/** Answers each message with "re: <message>" and finishes, unless `hold` keeps it streaming. */
function answer({ hold = false } = {}) {
  stream.mockImplementation((body: { message: string }, cb: StreamCallbacks) => {
    cb.onSession("s1");
    cb.onText(`re: ${body.message}`);
    if (!hold) cb.onDone();
    return Promise.resolve();
  });
}

beforeEach(() => {
  localStorage.clear();
  localStorage.setItem("sazed-mute", "true");
  stream.mockReset();
  getConversation.mockReset();
  micVadNew.mockReset();
  micVadNew.mockReturnValue(new Promise(() => {}));
  vi.stubGlobal("AudioContext", class {
    state = "running";
    onstatechange = null;
    close() {
      return Promise.resolve();
    }
  });
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
});

afterEach(() => vi.unstubAllGlobals());

describe("useVoice's turns", () => {
  it("keeps earlier turns on screen as the conversation goes on", async () => {
    answer();
    const root = await mount();
    for (const q of ["one", "two", "three"]) await act(async () => voice.ask(q));
    expect(voice.exchanges.map((e) => [e.question, e.answer])).toEqual([
      ["one", "re: one"],
      ["two", "re: two"],
      ["three", "re: three"],
    ]);
    expect(stream.mock.calls.map(([body]) => body.session_id)).toEqual([undefined, "s1", "s1"]);
    act(() => root.unmount());
  });

  it("keeps a reply cut off by a stop as text, marked as cut", async () => {
    answer({ hold: true });
    const root = await mount();
    await act(async () => voice.ask("tell me a story"));
    expect(voice.phase).toBe("thinking");
    act(() => voice.tapMic());
    expect(voice.phase).toBe("idle");
    expect(voice.exchange).toMatchObject({ answer: "re: tell me a story", cut: "stopped" });
    act(() => root.unmount());
  });

  it("keeps a reply Pryce spoke over as text, marked as cut by speech", async () => {
    const vad = { listening: true, setOptions: vi.fn(), start: vi.fn(() => Promise.resolve()), pause: vi.fn(() => Promise.resolve()), destroy: vi.fn(() => Promise.resolve()) };
    micVadNew.mockResolvedValue(vad);
    answer({ hold: true });
    const root = await mount();
    const { onSpeechRealStart } = micVadNew.mock.calls[0][0] as { onSpeechRealStart: () => void };
    await act(async () => voice.ask("read me the news"));
    act(() => onSpeechRealStart());
    expect(voice.phase).toBe("listening");
    expect(voice.exchange).toMatchObject({ answer: "re: read me the news", cut: "spoke" });
    act(() => root.unmount());
  });

  it("restores the Display's session after a reload and keeps talking in it", async () => {
    localStorage.setItem("sazed-display-session", JSON.stringify({ id: "s0", at: Date.now() }));
    getConversation.mockResolvedValue({
      session_id: "s0",
      message_count: 2,
      messages: [
        { role: "user", content: "earlier", timestamp: "2026-12-03T09:00:00Z" },
        { role: "assistant", content: [{ type: "text", text: "sure" }], timestamp: "2026-12-03T09:00:02Z" },
      ],
    });
    answer();
    const root = await mount();
    expect(getConversation).toHaveBeenCalledWith("s0");
    expect(voice.exchanges.map((e) => e.question)).toEqual(["earlier"]);
    await act(async () => voice.ask("and now"));
    expect(stream.mock.calls[0][0].session_id).toBe("s0");
    expect(voice.exchanges.map((e) => e.question)).toEqual(["earlier", "and now"]);
    act(() => root.unmount());
  });

  it("starts clean when the stored session is older than the idle limit", async () => {
    localStorage.setItem("sazed-display-session", JSON.stringify({ id: "s0", at: Date.now() - 11 * 60_000 }));
    getConversation.mockResolvedValue({ session_id: "s0", message_count: 1, messages: [{ role: "user", content: "old", timestamp: "2026-12-03T09:00:00Z" }] });
    answer();
    const root = await mount();
    expect(voice.exchanges.map((e) => e.question)).toEqual(["old"]);
    await act(async () => voice.ask("new day"));
    expect(stream.mock.calls[0][0].session_id).toBeUndefined();
    expect(voice.exchanges.map((e) => e.question)).toEqual(["new day"]);
    expect(JSON.parse(localStorage.getItem("sazed-display-session")!).id).toBe("s1");
    act(() => root.unmount());
  });
});
