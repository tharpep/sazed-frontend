// @vitest-environment happy-dom
import { createElement } from "react";
import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const micVadNew = vi.hoisted(() => vi.fn());
vi.mock("@ricky0123/vad-web", () => ({ MicVAD: { new: micVadNew } }));
vi.mock("@/api/audio", () => ({
  fetchVoices: () => Promise.reject(new Error("offline")),
  fetchSpeechAudio: vi.fn(),
  transcribeAudio: vi.fn(),
}));

import { DEFAULT_SILENCE_WAIT_MS, useVoice, VAD_MODEL } from "./useVoice";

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

beforeEach(() => {
  localStorage.clear();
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

describe("useVoice's MicVAD options", () => {
  it("asks for the v6 model and the 800 ms silence wait by default", async () => {
    const root = await mount();
    expect(VAD_MODEL).toBe("v6");
    expect(DEFAULT_SILENCE_WAIT_MS).toBe(800);
    expect(micVadNew).toHaveBeenCalledWith(expect.objectContaining({ model: "v6", redemptionMs: 800 }));
    act(() => root.unmount());
  });

  it("uses the wait chosen on the device", async () => {
    localStorage.setItem("sazed-voice-silence-ms", "1200");
    const root = await mount();
    expect(micVadNew).toHaveBeenCalledWith(expect.objectContaining({ redemptionMs: 1200 }));
    expect(voice.silenceWaitMs).toBe(1200);
    act(() => voice.chooseSilenceWait(650));
    expect(localStorage.getItem("sazed-voice-silence-ms")).toBe("650");
    expect(voice.silenceWaitMs).toBe(650);
    act(() => root.unmount());
  });
});
