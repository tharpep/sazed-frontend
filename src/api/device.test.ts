import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { DEVICE_KEY, deviceFor } from "./device";

let stored: Map<string, string>;

beforeEach(() => {
  stored = new Map();
  vi.stubGlobal("localStorage", {
    getItem: (key: string) => stored.get(key) ?? null,
    setItem: (key: string, value: string) => void stored.set(key, value),
  });
});

afterEach(() => vi.unstubAllGlobals());

function blocked(): never {
  throw new Error("blocked");
}

const blockedStorage: [string, Partial<Storage>][] = [
  ["read", { getItem: blocked }],
  ["written", { getItem: () => null, setItem: blocked }],
];

describe("deviceFor", () => {
  it("names the same device on every request from one browser", () => {
    expect(deviceFor("console")).toBe(deviceFor("console"));
    expect(deviceFor("console")).toBe(`console:${stored.get(DEVICE_KEY)}`);
  });

  it("keeps the id a browser already has", () => {
    stored.set(DEVICE_KEY, "kept");
    expect(deviceFor("display")).toBe("display:kept");
  });

  it("tells the console from the Display in one browser", () => {
    expect(deviceFor("console")).not.toBe(deviceFor("display"));
  });

  it("fits the server's 100 characters", () => {
    expect(deviceFor("console").length).toBeLessThanOrEqual(100);
    expect(deviceFor("display").length).toBeLessThanOrEqual(100);
  });

  it.each(blockedStorage)("still names one device when storage cannot be %s", (_verb, storage) => {
    vi.stubGlobal("localStorage", storage);
    const first = deviceFor("console");
    expect(first).toMatch(/^console:.+/);
    expect(deviceFor("console")).toBe(first);
  });
});
