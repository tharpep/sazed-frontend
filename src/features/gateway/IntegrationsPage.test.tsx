// @vitest-environment happy-dom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

import { healthFor, integrationsFor, metricsFor } from "@/dev/mocks/integrations/data";

vi.mock("@/api/client", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/api/client")>()),
  apiFetch: vi.fn(),
  gatewayFetch: vi.fn(),
}));

import { apiFetch, gatewayFetch } from "@/api/client";
import { useNavStore } from "@/store/navStore";
import { IntegrationsPage } from "./IntegrationsPage";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let root: Root;
let down: { gateway: boolean; abilities: boolean; sazed: boolean };

const text = () => document.body.textContent ?? "";
const alertText = () => document.querySelector('[role="alert"]')?.textContent?.trim();
const foldOpen = (title: string) =>
  [...document.querySelectorAll("button")].find((b) => b.textContent?.startsWith(title))?.getAttribute("aria-expanded");
const comeBack = () => act(async () => void document.dispatchEvent(new Event("visibilitychange")));
const settle = () => act(async () => void (await new Promise((r) => setTimeout(r, 0))));

async function press(label: string) {
  const button = [...document.querySelectorAll<HTMLElement>("button")].find((b) => b.textContent?.trim().startsWith(label));
  if (!button) throw new Error(`no "${label}" button in: ${text()}`);
  await act(async () => button.click());
  await settle();
}

async function open() {
  await act(async () => root.render(<IntegrationsPage />));
  await settle();
}

beforeEach(() => {
  useNavStore.getState().go("system", "integrations");
  useNavStore.getState().setSub("system:activity", "errors");
  down = { gateway: false, abilities: false, sazed: false };
  vi.mocked(gatewayFetch).mockImplementation(async (path: string) => {
    if (down.gateway) throw new Error("502 Bad Gateway");
    if (path.endsWith("/integrations")) return integrationsFor("real");
    if (down.abilities) throw new Error("500 Internal Server Error");
    return healthFor("real");
  });
  vi.mocked(apiFetch).mockImplementation(async () => {
    if (down.sazed) throw new Error("502 Bad Gateway");
    return metricsFor("real");
  });
  document.body.innerHTML = '<div id="root"></div>';
  root = createRoot(document.getElementById("root")!);
});

afterEach(async () => {
  await act(async () => root.unmount());
  vi.clearAllMocks();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

it("puts what is wrong, and what it stops, above everything else", async () => {
  await open();
  expect(text()).toContain("GNews isn't set up. 3 tool calls failed.");
  const flagged = document.querySelector('[aria-label="Needs a look"]')!;
  expect(flagged.textContent).toContain("No API key. News search runs without GNews results.");
  expect(flagged.textContent).not.toContain("Tavily");
  expect(text().indexOf("Needs a look")).toBeLessThan(text().indexOf("Sazed's tool calls"));
  expect(text().indexOf("Sazed's tool calls")).toBeLessThan(text().indexOf("Set up"));
});

it.each([
  ["phone", true, "false"],
  ["desktop", false, "true"],
])("on a %s, folds what works accordingly", async (_screen, isPhone, expanded) => {
  vi.spyOn(window, "matchMedia").mockImplementation(
    () => ({ matches: isPhone, addEventListener: () => {}, removeEventListener: () => {} }) as unknown as MediaQueryList
  );
  await open();
  expect(foldOpen("Set up")).toBe(expanded);
  expect(foldOpen("Most used tools")).toBe(expanded);
  expect(foldOpen("What the gateway can do")).toBe("false");
});

it("keeps the last good answer when a reload fails, and the same button retries", async () => {
  await open();
  const reload = [...document.querySelectorAll("button")].find((b) => b.textContent === "Check again")!;
  down.gateway = true;
  await press("Check again");
  expect(alertText()).toMatch(/^Couldn't reach the gateway\. Showing service status from .+ and what the gateway can do from /);
  expect(text()).toContain("GNews isn't set up.");
  expect(text()).not.toContain("502");
  expect(reload.isConnected && reload.textContent).toBe("Try again");

  down.gateway = false;
  await press("Try again");
  expect(alertText()).toBeUndefined();
  expect(reload.isConnected && reload.textContent).toBe("Check again");
});

it("shows Sazed's calls when the gateway is down", async () => {
  down.gateway = true;
  await open();
  expect(alertText()).toBe("Couldn't reach the gateway. Service status and what the gateway can do didn't load.");
  expect(text()).toContain("98.6% of 214 calls succeeded");
});

it("shows the services when Sazed is down", async () => {
  down.sazed = true;
  await open();
  expect(alertText()).toContain("Couldn't load Sazed's tool calls.");
  expect(text()).toContain("GNews isn't set up.");
});

it("doesn't call the gateway unreachable when it answered one of two questions", async () => {
  down.abilities = true;
  await open();
  expect(alertText()).toContain("Couldn't load what the gateway can do.");
  expect(alertText()).not.toContain("reach");
});

const hang = (_path: string, options?: RequestInit) =>
  new Promise<never>((_, reject) => options?.signal?.addEventListener("abort", () => reject(new Error("aborted"))));

it("gives up on a gateway that never answers", async () => {
  vi.useFakeTimers();
  vi.mocked(gatewayFetch).mockImplementation(hang);
  await act(async () => root.render(<IntegrationsPage />));
  await act(async () => void (await vi.advanceTimersByTimeAsync(7_900)));
  expect(alertText()).toBeUndefined();
  await act(async () => void (await vi.advanceTimersByTimeAsync(200)));
  expect(alertText()).toContain("Couldn't reach the gateway.");
  expect(text()).toContain("98.6% of 214 calls succeeded");
});

it("checks again when the page comes back into view, and names the day when it can't", async () => {
  vi.useFakeTimers({ now: new Date(2026, 11, 23, 21, 14) });
  await act(async () => root.render(<IntegrationsPage />));
  await act(async () => void (await vi.advanceTimersByTimeAsync(1)));
  expect(text()).toMatch(/Checked 9:14/);

  vi.setSystemTime(new Date(2026, 11, 24, 7, 30));
  down.gateway = true;
  await comeBack();
  expect(alertText()).toMatch(/service status from yesterday 9:14/);

  down.gateway = false;
  await comeBack();
  expect(text()).toMatch(/Checked 7:30/);
});

it("asks once more, before raising an alarm, when the page came back during a check that failed", async () => {
  vi.useFakeTimers();
  vi.mocked(gatewayFetch).mockImplementation(hang);
  await act(async () => root.render(<IntegrationsPage />));
  const asked = vi.mocked(gatewayFetch).mock.calls.length;
  await comeBack();
  expect(vi.mocked(gatewayFetch).mock.calls.length).toBe(asked);

  vi.mocked(gatewayFetch).mockImplementation(async (path) => (path.endsWith("/integrations") ? integrationsFor("real") : healthFor("real")));
  await act(async () => void (await vi.advanceTimersByTimeAsync(8_100)));
  expect(alertText()).toBeUndefined();
  expect(text()).toContain("GNews isn't set up.");
});

it("opens Activity on its errors when calls failed", async () => {
  useNavStore.getState().setSub("system:activity", "all");
  await open();
  await press("See errors in Activity");
  const nav = useNavStore.getState();
  expect(nav.sub["system:activity"]).toBe("errors");
  expect(nav.hub).toBe("system");
  expect(nav.view.system).toBe("activity");
});

it("still leads to Activity on a day without calls", async () => {
  vi.mocked(apiFetch).mockImplementation(async () => metricsFor("empty"));
  await open();
  await press("Open Activity");
  expect(useNavStore.getState().view.system).toBe("activity");
  expect(useNavStore.getState().sub["system:activity"]).toBe("all");
});

it("shows and hides the longer list of failing tools", async () => {
  vi.mocked(apiFetch).mockImplementation(async () => metricsFor("worst"));
  await open();
  const rows = () => [...document.querySelectorAll('[aria-label^="Sazed\'s tool calls"] .text-err')].length;
  expect(rows()).toBe(3);
  await press("3 more");
  expect(rows()).toBe(6);
  await press("Show fewer");
  expect(rows()).toBe(3);
});
