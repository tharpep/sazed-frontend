import { describe, expect, it, vi } from "vitest";

vi.mock("@ricky0123/vad-web", () => ({ MicVAD: { new: vi.fn() } }));

import { matchWake } from "./useVoice";

describe("matchWake", () => {
  it.each(["Hey Sazd, what's next?", "Hey sawsed what's next"])("wakes on Parakeet's spelling: %s", (t) => {
    expect(matchWake(t)).toMatch(/what's next/);
  });

  it.each(["Hey Sazed, what's next", "Hey saws what's next", "ok sized what's next", "Hi say zed what's next", "Sassed what's next", "zed what's next"])(
    "still wakes on today's spelling: %s",
    (t) => {
      expect(matchWake(t)).toMatch(/what's next/);
    }
  );

  it.each(["He said no", "he saws wood", "What is the weather like today?"])("does not wake on: %s", (t) => {
    expect(matchWake(t)).toBeNull();
  });
});
