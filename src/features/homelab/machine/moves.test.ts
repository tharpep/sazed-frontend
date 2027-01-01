import { beforeEach, describe, expect, it, vi } from "vitest";

import { ApiError } from "@/api/client";
import { restartContainer, type MapContainer, type Service } from "@/api/homelab";

import type { MachineData } from "./model";
import { forget, forgetRefusals, press, settle, useMoves, wasRefused } from "./moves";

vi.mock("@/api/homelab", () => ({ restartContainer: vi.fn(), startContainer: vi.fn() }));
const restart = vi.mocked(restartContainer);

const NOW = Date.UTC(2026, 11, 10, 9, 0);
const ASKED = NOW - 60_000;
const LONG_AGO = NOW - 200_000;
const restartTools = () => press(200, "Tools", "restart");
const refusal = (status: number) => new ApiError(JSON.stringify({ detail: "no" }), status);

function answer(over: Partial<MapContainer>, live: Partial<NonNullable<Service["live"]>> = {}): MachineData {
  const alpha = { id: "alpha", name: "Alpha", container: 200, lifecycle: "active", private: false, live: { up: true, checked_ok: true, checked_at: new Date(NOW).toISOString(), ...live } };
  return {
    services: { services: [alpha] },
    map: { nodes: [{ containers: [{ vmid: 200, status: "running", uptime_seconds: 30, ...over }] }] },
    host: null,
    storage: null,
  } as unknown as MachineData;
}

const under = (askedAt: number) => ({ moves: { 200: { askedAt, power: "restart" as const } }, problems: {} });
const problemAfter = (data: MachineData | null) => settle(under(LONG_AGO), data, NOW, false).problems[200]?.text;

beforeEach(() => {
  restart.mockReset();
  useMoves.setState({ moves: {}, problems: {} });
});

describe("what the server's answer to a restart means", () => {
  it.each([
    ["Proxmox saying no", refusal(502), true],
    ["not being allowed", new ApiError("Forbidden", 403), true],
    ["a Proxmox timeout", refusal(504), false],
    ["a dead gateway behind the proxy", new ApiError("Bad Gateway", 502), false],
    ["an empty answer", new ApiError("null", 500), false],
    ["a cut connection", new TypeError("Failed to fetch"), false],
  ])("%s", (_, err, refused) => {
    expect(wasRefused(err)).toBe(refused);
  });
});

describe("pressing restart", () => {
  it("sends one request however often it is pressed", async () => {
    restart.mockResolvedValue(undefined as never);
    await Promise.all([restartTools(), restartTools()]);
    expect(await restartTools()).toBe("It was already asked for in the last 3 minutes.");
    expect(restart).toHaveBeenCalledTimes(1);
  });

  it("can be sent again once the first has been given up on", async () => {
    restart.mockResolvedValue(undefined as never);
    useMoves.setState({ moves: { 200: { askedAt: Date.now() - 200_000, power: "restart" } } });
    expect(await restartTools()).toBeNull();
    expect(restart).toHaveBeenCalledTimes(1);
  });

  it("gives the button back with the reason when refused", async () => {
    restart.mockRejectedValue(refusal(502));
    await restartTools();
    expect(useMoves.getState()).toEqual({
      moves: {},
      problems: { 200: { text: "Couldn't restart Tools. Proxmox didn't take the request.", short: "Couldn't restart", askedAt: null } },
    });
  });

  it("keeps watching when the answer is lost", async () => {
    restart.mockRejectedValue(new TypeError("Failed to fetch"));
    await restartTools();
    expect(useMoves.getState().moves[200]?.power).toBe("restart");
    expect(useMoves.getState().problems).toEqual({});
  });
});

describe("how a restart ends", () => {
  it("goes on while it isn't back", () => {
    const was = under(ASKED);
    expect(settle(was, answer({}, { checked_ok: false }), NOW, false)).toEqual(was);
    expect(settle(was, null, NOW, false)).toEqual(was);
  });

  it("ends quietly once it is back, however late", () => {
    expect(settle(under(ASKED), answer({}), NOW, false)).toEqual({ moves: {}, problems: {} });
    expect(settle(under(LONG_AGO), answer({}), NOW, false)).toEqual({ moves: {}, problems: {} });
  });

  it("says after 3 minutes what is known", () => {
    expect(problemAfter(null)).toBe("No word from it after 3 minutes.");
    expect(problemAfter(answer({ status: "stopped" }))).toBe("It hasn't come back after 3 minutes.");
    expect(problemAfter(answer({ uptime_seconds: 86_400 }))).toBe("It hasn't restarted after 3 minutes.");
    expect(problemAfter(answer({}, { checked_ok: false }))).toBeNull();
  });

  it("takes that back once it does come back", () => {
    const late = settle(under(LONG_AGO), answer({ status: "stopped" }), NOW, false);
    expect(settle(late, answer({ status: "stopped" }), NOW, false)).toEqual(late);
    expect(settle(late, answer({}), NOW, false).problems).toEqual({});
  });
});

describe("what is forgotten", () => {
  const refused = { text: "a", short: "a", askedAt: null };
  const late = { text: "b", short: "b", askedAt: ASKED };

  it("closing a panel forgets only that box's", () => {
    useMoves.setState({ problems: { 200: refused, 201: refused } });
    forget(200);
    expect(useMoves.getState().problems).toEqual({ 201: refused });
  });

  it("leaving the page forgets refusals and keeps what is still unsettled", () => {
    useMoves.setState({ problems: { 200: refused, 201: late } });
    forgetRefusals();
    expect(useMoves.getState().problems).toEqual({ 201: late });
  });
});
