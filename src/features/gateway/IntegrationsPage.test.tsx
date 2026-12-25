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
let down: { gateway: boolean; sazed: boolean };

const text = () => document.body.textContent ?? "";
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
  down = { gateway: false, sazed: false };
  vi.mocked(gatewayFetch).mockImplementation(async (path: string) => {
    if (down.gateway) throw new Error("502 Bad Gateway");
    return path.endsWith("/integrations") ? integrationsFor("real") : healthFor("real");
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
});

it("leads with what is wrong and what it stops", async () => {
  await open();
  expect(text()).toContain("GNews isn't set up. 3 tool calls failed.");
  const flagged = document.querySelector('[aria-label="Needs a look"]')!;
  expect(flagged.textContent).toContain("No API key. News search runs without GNews results.");
  expect(flagged.textContent).not.toContain("Tavily");
});

it("keeps the last good answer when a reload fails, and says how old it is", async () => {
  await open();
  down.gateway = true;
  await press("Check again");
  expect(document.querySelector('[role="alert"]')!.textContent).toMatch(/Couldn't reach the gateway\. Showing service status from .+ and what it can do from /);
  expect(text()).toContain("GNews isn't set up.");
  expect(text()).not.toContain("502");

  down.gateway = false;
  await press("Try again");
  expect(document.querySelector('[role="alert"]')).toBeNull();
});

it("shows what loaded when only one side answers", async () => {
  down.gateway = true;
  await open();
  expect(text()).toContain("Couldn't reach the gateway. Service status and what it can do didn't load.");
  expect(text()).toContain("98.6% of 214 calls succeeded");
  expect(text()).not.toContain("services");
});

it("opens Activity on its errors when calls failed", async () => {
  await open();
  await press("See errors in Activity");
  const nav = useNavStore.getState();
  expect(nav.sub["system:activity"]).toBe("errors");
  expect(nav.hub).toBe("system");
});
