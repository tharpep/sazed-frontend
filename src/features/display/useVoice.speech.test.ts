// @vitest-environment happy-dom
import { createElement } from "react";
import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { StreamCallbacks } from "@/api/chat";
import { ApiError } from "@/api/client";

const micVadNew = vi.hoisted(() => vi.fn());
vi.mock("@ricky0123/vad-web", () => ({ MicVAD: { new: micVadNew } }));
const fetchSpeechAudio = vi.hoisted(() => vi.fn());
const postVoiceTurn = vi.hoisted(() => vi.fn(() => Promise.resolve()));
vi.mock("@/api/audio", () => ({
  fetchVoices: () => Promise.reject(new Error("offline")),
  fetchSpeechAudio,
  transcribeAudio: () => new Promise(() => {}),
  postVoiceTurn,
}));
const stream = vi.hoisted(() => vi.fn());
vi.mock("@/api/chat", () => ({ postMessageStream: stream }));
vi.mock("@/api/conversations", () => ({ getCurrentConversation: () => new Promise(() => {}) }));

import { useVoice } from "./useVoice";

let voice: ReturnType<typeof useVoice>;

function Probe() {
  voice = useVoice();
  return null;
}

async function mount() {
  const root = createRoot(document.createElement("div"));
  await act(async () => root.render(createElement(Probe)));
  return root;
}

/** Answers with two sentences and finishes. */
function answerTwoSentences() {
  stream.mockImplementation((_body: unknown, cb: StreamCallbacks) => {
    cb.onSession("s1");
    cb.onText("First sentence here. Second sentence here.");
    cb.onDone();
    return Promise.resolve();
  });
}

const speak = vi.fn();

/** Speech fetched for replies; the filler store fetches its clips without a reply id. */
function replyCalls() {
  return fetchSpeechAudio.mock.calls.filter(([opts]) => opts.reply_id !== undefined);
}

class FakeSource {
  buffer: unknown = null;
  onended: (() => void) | null = null;
  connect() {}
  disconnect() {}
  start() {
    queueMicrotask(() => this.onended?.());
  }
  stop() {}
}

beforeEach(() => {
  localStorage.clear();
  localStorage.setItem("sazed-voice-uri", "fish:ref-1");
  stream.mockReset();
  fetchSpeechAudio.mockReset();
  postVoiceTurn.mockClear();
  speak.mockReset();
  micVadNew.mockReset();
  micVadNew.mockReturnValue(new Promise(() => {}));
  vi.stubGlobal("AudioContext", class {
    state = "running";
    currentTime = 0;
    destination = {};
    onstatechange = null;
    resume() {
      return Promise.resolve();
    }
    close() {
      return Promise.resolve();
    }
    decodeAudioData() {
      return Promise.resolve({ duration: 0.1 });
    }
    createBufferSource() {
      return new FakeSource();
    }
  });
  vi.stubGlobal("speechSynthesis", { speak, cancel: vi.fn(), getVoices: () => [], addEventListener: vi.fn(), removeEventListener: vi.fn() });
  vi.stubGlobal("SpeechSynthesisUtterance", class {
    constructor(public text: string) {}
  });
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
});

afterEach(() => vi.unstubAllGlobals());

async function settle() {
  for (let i = 0; i < 5; i++) await act(async () => {});
}

describe("useVoice's speech out", () => {
  it("sends one reply id for every sentence of a reply and a new one for the next reply", async () => {
    fetchSpeechAudio.mockResolvedValue({ audio: new ArrayBuffer(4), engine: "fish" });
    answerTwoSentences();
    const root = await mount();
    await act(async () => voice.ask("one"));
    await settle();
    await act(async () => voice.ask("two"));
    await settle();
    const ids = replyCalls().map(([opts]) => opts.reply_id as string);
    expect(ids).toHaveLength(4);
    expect(ids[0]).toBe(ids[1]);
    expect(ids[2]).toBe(ids[3]);
    expect(ids[0]).not.toBe(ids[2]);
    expect(replyCalls()[0][0]).toMatchObject({ engine: "fish", voice: "ref-1" });
    act(() => root.unmount());
  });

  it.each([
    ["a 502", 502],
    ["a 500", 500],
  ])("never reaches the browser voice when Sazed itself answers %s", async (_label, status) => {
    const body = JSON.stringify({ detail: "Fish Audio failed (status 500) and Kokoro TTS failed: refused" });
    fetchSpeechAudio.mockRejectedValue(new ApiError(body, status));
    answerTwoSentences();
    const root = await mount();
    await act(async () => voice.ask("hello"));
    await settle();
    expect(replyCalls()).toHaveLength(2);
    expect(speak).not.toHaveBeenCalled();
    expect(voice.phase).toBe("idle");
    act(() => root.unmount());
  });

  it.each([
    ["a network failure", new TypeError("Failed to fetch")],
    ["a proxy's 502 for a dead Sazed", new ApiError("HTTP 502", 502)],
    ["a proxy's 504 page", new ApiError("<html>504 Gateway Time-out</html>", 504)],
  ])("keeps the browser voice for when Sazed cannot be reached: %s", async (_label, err) => {
    fetchSpeechAudio.mockRejectedValue(err);
    answerTwoSentences();
    const root = await mount();
    await act(async () => voice.ask("hello"));
    await settle();
    expect(speak).toHaveBeenCalledTimes(2);
    act(() => root.unmount());
  });

  it("records a reply Kokoro spoke for Fish as fish>kokoro", async () => {
    fetchSpeechAudio.mockResolvedValue({ audio: new ArrayBuffer(4), engine: "kokoro" });
    answerTwoSentences();
    const root = await mount();
    await act(async () => voice.ask("hello"));
    await settle();
    expect(postVoiceTurn).toHaveBeenCalledWith(expect.objectContaining({ engine: "fish>kokoro", outcome: "spoken" }));
    act(() => root.unmount());
  });
});
