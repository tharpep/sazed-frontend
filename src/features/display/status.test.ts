import { describe, expect, it, vi } from "vitest";

vi.mock("@ricky0123/vad-web", () => ({ MicVAD: { new: vi.fn() } }));

import { toolCallPending } from "@/lib/toolMap";
import { glowFor } from "./EdgeGlow";
import { screenClass, showsNightFace, statusLine, type StatusInput } from "./status";

const base: StatusInput = { phase: "idle", conversation: true, canListen: true, interrupts: true, tools: [] };

describe("glowFor", () => {
  it("is off at rest", () => {
    expect(glowFor("idle")).toBeNull();
  });

  it("lights for listening, thinking and speaking, brightest while speaking", () => {
    const [listening, thinking, speaking] = (["listening", "thinking", "speaking"] as const).map(glowFor);
    expect(listening && thinking && speaking).toBeTruthy();
    expect(speaking!.width).toBeGreaterThan(listening!.width);
    expect(speaking!.blur).toBeGreaterThan(thinking!.blur);
    expect(thinking!.pulse).toBe(true);
  });
});

describe("screenClass", () => {
  it("forces the dark palette at night, dimmed to the shell step", () => {
    expect(screenClass(true).split(" ")).toEqual(expect.arrayContaining(["dark", "bg-sidebar"]));
  });

  it("follows the console's theme by day, on the page background", () => {
    expect(screenClass(false).split(" ")).not.toContain("dark");
    expect(screenClass(false).split(" ")).toContain("bg-bg");
  });

  it("never paints pure black", () => {
    expect(`${screenClass(true)} ${screenClass(false)}`).not.toMatch(/bg-black/);
  });
});

describe("showsNightFace", () => {
  const quiet = { nightHours: true, engaged: false, sinceTurnMs: Infinity, sinceTapMs: Infinity };

  it("holds the night face through speech in the room that never became a turn", () => {
    expect(showsNightFace(quiet)).toBe(true);
  });

  it("lifts it for a real turn and 90 s after, and 30 s after a tap", () => {
    expect(showsNightFace({ ...quiet, engaged: true })).toBe(false);
    expect(showsNightFace({ ...quiet, sinceTurnMs: 89_000 })).toBe(false);
    expect(showsNightFace({ ...quiet, sinceTurnMs: 91_000 })).toBe(true);
    expect(showsNightFace({ ...quiet, sinceTapMs: 29_000 })).toBe(false);
    expect(showsNightFace({ ...quiet, sinceTapMs: 31_000 })).toBe(true);
  });

  it("never shows by day", () => {
    expect(showsNightFace({ ...quiet, nightHours: false })).toBe(false);
  });
});

describe("statusLine", () => {
  it("says whether the mic is listening for the wake word at rest", () => {
    expect(statusLine(base)).toEqual({ text: "Mic on, say Sazed", live: false });
    expect(statusLine({ ...base, conversation: false }).text).toBe("Mic off until you tap");
    expect(statusLine({ ...base, canListen: false }).text).toBe("No mic here, type to ask");
  });

  it("names the tool Sazed is running while it thinks", () => {
    expect(statusLine({ ...base, phase: "thinking", tools: [toolCallPending("get_calendar")] })).toEqual({ text: "get calendar", live: true });
    expect(statusLine({ ...base, phase: "thinking" }).text).toBe("Thinking");
  });

  it("tells Pryce he can talk over Sazed only when interrupts are on", () => {
    expect(statusLine({ ...base, phase: "speaking" }).text).toBe("Speaking, say stop or just talk");
    expect(statusLine({ ...base, phase: "speaking", interrupts: false }).text).toBe("Speaking");
  });
});
