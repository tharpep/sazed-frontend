// @vitest-environment happy-dom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/api/client", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/api/client")>()),
  apiFetch: vi.fn(),
  gatewayFetch: vi.fn(),
}));
vi.mock("./useDisplayFeed", () => ({
  useDisplayFeed: () => ({ events: [], mail: null, services: [], mediaFree: null, weather: null, online: true }),
}));
const voice = vi.hoisted(() => ({ phase: "idle", engaged: false, turnEndedAt: 0 }));
vi.mock("./useVoice", () => ({
  useVoice: () => ({
    phase: voice.phase,
    exchanges: [],
    exchange: null,
    engaged: voice.engaged,
    turnEndedAt: voice.turnEndedAt,
    canListen: false,
    tapMic: () => undefined,
  }),
}));
vi.mock("./TalkBar", () => ({ TalkBar: () => null }));
vi.mock("@/lib/liveStream", () => ({ listen: () => () => undefined, isConnected: () => false }));

import { apiFetch, gatewayFetch } from "@/api/client";

import { DisplayPage } from "./DisplayPage";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const MINUTE = 60_000;
const WALL_OPEN = { page: "display", device: "wall" };

let host: HTMLDivElement;
let root: Root;
let postFails: boolean;
const realMatchMedia = window.matchMedia;

const answer = (path: string) =>
  path === "/use/opens" && !postFails ? Promise.resolve(null) : Promise.reject(new Error(`no answer from ${path}`));

const opens = () =>
  vi
    .mocked(apiFetch)
    .mock.calls.filter(([path]) => path === "/use/opens")
    .map(([, options]) => JSON.parse(options?.body as string));

const wait = (ms: number) => act(async () => void (await vi.advanceTimersByTimeAsync(ms)));
const someoneComesNear = () => act(async () => void window.dispatchEvent(new KeyboardEvent("keydown", { key: "a" })));

async function phase(next: "idle" | "listening" | "thinking" | "speaking") {
  voice.phase = next;
  await wait(10_000);
}

async function turnStarts() {
  voice.engaged = true;
  await phase("listening");
}

async function turnEnds() {
  await phase("thinking");
  await phase("speaking");
  voice.engaged = false;
  voice.turnEndedAt = Date.now();
  await phase("idle");
}

async function spokenTurn() {
  await turnStarts();
  await turnEnds();
}

async function open() {
  Object.assign(window, { innerWidth: 869, innerHeight: 411 });
  window.matchMedia = ((query: string) => ({
    matches: query === "(pointer: coarse)",
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  })) as never;
  await act(async () => root.render(<DisplayPage />));
  await wait(0);
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "setInterval", "clearInterval", "Date", "performance"] });
  vi.setSystemTime(new Date(2026, 11, 10, 8, 0));
  vi.stubGlobal("ResizeObserver", class { observe() {} disconnect() {} });
  vi.stubEnv("PROD", true);
  vi.spyOn(navigator, "webdriver", "get").mockReturnValue(false);
  localStorage.clear();
  Object.assign(voice, { phase: "idle", engaged: false, turnEndedAt: 0 });
  postFails = false;
  vi.mocked(apiFetch).mockReset().mockImplementation(answer);
  vi.mocked(gatewayFetch).mockReset().mockImplementation(answer);
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
  window.matchMedia = realMatchMedia;
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("the wall's count", () => {
  it("counts none for the first reading or while the display runs by itself", async () => {
    await open();
    await wait(30 * MINUTE);
    expect(opens()).toEqual([]);
  });

  it.each([3, 30])("counts one when someone comes near after %i minutes", async (away) => {
    await open();
    await wait(away * MINUTE);
    await someoneComesNear();
    expect(opens()).toEqual([WALL_OPEN]);
    await wait(MINUTE);
    await someoneComesNear();
    expect(opens()).toEqual([WALL_OPEN]);
  });

  it("counts again for the next approach", async () => {
    await open();
    await wait(3 * MINUTE);
    await someoneComesNear();
    await wait(3 * MINUTE);
    await someoneComesNear();
    expect(opens()).toEqual([WALL_OPEN, WALL_OPEN]);
  });

  it.each([3, 30])("counts one when a spoken turn starts after %i minutes with nobody near", async (away) => {
    await open();
    await wait(away * MINUTE);
    await turnStarts();
    expect(opens()).toEqual([WALL_OPEN]);
    await turnEnds();
    expect(opens()).toEqual([WALL_OPEN]);
  });

  it("counts none for sound it hears that starts no turn", async () => {
    await open();
    await wait(3 * MINUTE);
    await phase("listening");
    await phase("idle");
    expect(opens()).toEqual([]);
  });

  it("counts none for a spoken turn that starts while someone is near", async () => {
    await open();
    await spokenTurn();
    expect(opens()).toEqual([]);
  });

  it("counts the approach once when a turn follows it", async () => {
    await open();
    await wait(3 * MINUTE);
    await someoneComesNear();
    await spokenTurn();
    expect(opens()).toEqual([WALL_OPEN]);
  });

  it("counts once for a turn from away, and nothing for what follows right after", async () => {
    await open();
    await wait(3 * MINUTE);
    await spokenTurn();
    await spokenTurn();
    await someoneComesNear();
    expect(opens()).toEqual([WALL_OPEN]);
  });

  it("drops an open that can't be sent", async () => {
    postFails = true;
    const errors = vi.spyOn(console, "error");
    await open();
    await wait(3 * MINUTE);
    await someoneComesNear();
    await wait(MINUTE);
    expect(opens()).toEqual([WALL_OPEN]);
    expect(errors).not.toHaveBeenCalled();
    expect(host.textContent).not.toContain("/use");
  });

  it.each([
    ["outside a production build", () => void vi.stubEnv("PROD", false)],
    ["when a program drives the browser", () => void vi.spyOn(navigator, "webdriver", "get").mockReturnValue(true)],
  ])("sends nothing %s", async (_name, arrange) => {
    arrange();
    await open();
    await wait(3 * MINUTE);
    await someoneComesNear();
    await wait(3 * MINUTE);
    await spokenTurn();
    expect(opens()).toEqual([]);
  });
});
