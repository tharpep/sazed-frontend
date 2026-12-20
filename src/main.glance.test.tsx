// @vitest-environment happy-dom
import { act, type ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const getLiveMock = vi.hoisted(() => vi.fn());

vi.mock("@/api/live", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/api/live")>()),
  getLive: getLiveMock,
}));
vi.mock("./App", () => ({ default: () => <div data-testid="console-app">console</div> }));
vi.mock("./features/display/DisplayPage", () => ({ DisplayPage: () => <div data-testid="display-page">display</div> }));
vi.mock("./features/auth/AuthGate", () => ({
  AuthGate: ({ children }: { children: ReactNode }) => <div data-testid="auth-gate">{children}</div>,
}));
vi.mock("./nav/history", () => ({ HistorySync: () => null }));
vi.mock("@react-oauth/google", () => ({ GoogleOAuthProvider: ({ children }: { children: ReactNode }) => <>{children}</> }));

import { NOW, payload, unit } from "./features/live/liveFixtures";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
vi.setConfig({ testTimeout: 60_000 });

async function open(path: string) {
  window.history.pushState({}, "", path);
  document.body.innerHTML = '<div id="root"></div>';
  vi.resetModules();
  await act(async () => {
    await import("./main");
    await vi.advanceTimersByTimeAsync(0);
  });
}

const byId = (id: string) => document.querySelector(`[data-testid="${id}"]`);

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date(NOW));
  getLiveMock.mockReset();
  getLiveMock.mockResolvedValue(payload({ running: [unit({ title: "Wire the live feed" })] }));
  Object.defineProperty(window, "matchMedia", {
    configurable: true,
    writable: true,
    value: (query: string) =>
      ({ matches: false, media: query, addEventListener: () => undefined, removeEventListener: () => undefined }) as unknown as MediaQueryList,
  });
});

afterEach(() => {
  document.body.innerHTML = "";
  vi.useRealTimers();
});

describe("the /glance route", () => {
  it("renders the live panel behind the auth gate", async () => {
    await open("/glance");
    expect(document.body.textContent).toContain("Wire the live feed");
    expect(document.body.textContent).toContain("last event");
    expect(byId("auth-gate")?.textContent).toContain("Wire the live feed");
    expect(getLiveMock).toHaveBeenCalled();
  });

  it("draws no console chrome around the panel", async () => {
    await open("/glance");
    expect(byId("console-app")).toBeNull();
    expect(document.querySelector("nav")).toBeNull();
    expect(document.querySelector('[role="tablist"]')).toBeNull();
  });

  it.each([
    ["/", "console-app"],
    ["/display", "display-page"],
  ])("leaves %s on its own page", async (path, id) => {
    await open(path);
    expect(byId(id)).not.toBeNull();
    expect(document.body.textContent).not.toContain("Wire the live feed");
    expect(getLiveMock).not.toHaveBeenCalled();
  });
});
