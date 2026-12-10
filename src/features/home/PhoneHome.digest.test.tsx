// @vitest-environment happy-dom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { Digest, DigestLine } from "@/api/record";

vi.mock("@/api/client", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/api/client")>()),
  apiFetch: vi.fn(),
  gatewayFetch: vi.fn(() => Promise.reject(new Error("no gateway in this test"))),
}));

import { apiFetch } from "@/api/client";

import { PhoneHome } from "./PhoneHome";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const FILED: DigestLine = {
  id: "record:1",
  kind: "did",
  at: "2026-12-10T14:00:00Z",
  who: "Notes filer",
  tool: "vault_file_note",
  effect: "filed note Thor Pro/grocery list.md",
  target: null,
  outcome: "done",
  detail: null,
  verdict: null,
};

const FAILED_RUN: DigestLine = {
  id: "run:r1",
  kind: "failed",
  at: "2026-12-10T13:00:00Z",
  who: "Morning brief",
  tool: null,
  effect: null,
  target: null,
  outcome: "error",
  detail: "RuntimeError: gateway returned 502: Bad Gateway",
  verdict: null,
};

const DIGEST: Digest = {
  timezone: "America/New_York",
  start: "2026-12-09T05:00:00Z",
  end: "2026-12-11T05:00:00Z",
  lines: [FILED, FAILED_RUN],
  unreviewed: 2,
  omitted: 0,
};

const FINE_FILED = "Fine: Filed note Thor Pro/grocery list.md";
const BRIEF_TITLE = "1 done on its own · 1 failed";

let host: HTMLDivElement;
let root: Root;
let finePost: { resolve: (r: unknown) => void; reject: (e: Error) => void };

function route(path: string, options?: RequestInit): Promise<unknown> {
  if (path.startsWith("/record/digest")) return Promise.resolve(structuredClone(DIGEST));
  if (options?.method === "POST" && path === "/record/lines/record%3A1/fine") {
    return new Promise((resolve, reject) => (finePost = { resolve, reject }));
  }
  if (path === "/board/command") {
    return Promise.resolve({ needs: [], working: [], done: { succeeded: 0, failed: 0, latest: [], window_hours: 24 }, sessions: [] });
  }
  if (path === "/board") return Promise.resolve({ cards: [] });
  if (path === "/activity/summary") return Promise.resolve({ now: { approvals_pending: 0 } });
  if (path.startsWith("/approvals")) return Promise.resolve({ approvals: [] });
  return Promise.reject(new Error(`unmocked ${path}`));
}

const settle = () => act(async () => void (await new Promise((r) => setTimeout(r, 0))));

const text = (el: Element | null) => el?.textContent ?? "";
const finePosts = () => vi.mocked(apiFetch).mock.calls.filter(([, o]) => o?.method === "POST");
const fineButton = () => document.body.querySelector<HTMLButtonElement>(`button[aria-label="${FINE_FILED}"]`);
const alert = () => document.body.querySelector('[role="alert"]');
const pageHas = (words: string) => text(host).includes(words);

function press(el: Element) {
  act(() => el.dispatchEvent(new MouseEvent("click", { bubbles: true })));
}

async function openPanel() {
  act(() => root.render(<PhoneHome />));
  await settle();
  const row = [...host.querySelectorAll("button")].find((b) => text(b).includes(BRIEF_TITLE));
  expect(row, "the digest row on Home").toBeTruthy();
  press(row!);
  await settle();
}

beforeEach(() => {
  vi.mocked(apiFetch).mockImplementation(route);
  window.matchMedia ??= (() => ({ matches: false, addEventListener: () => undefined, removeEventListener: () => undefined })) as never;
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
  vi.mocked(apiFetch).mockReset();
});

describe("PhoneHome digest", () => {
  it("shows the digest row under Since you last looked, counting each kind and leading with the failed line", async () => {
    act(() => root.render(<PhoneHome />));
    await settle();
    expect(pageHas(BRIEF_TITLE)).toBe(true);
    expect(pageHas("Morning brief failed")).toBe(true);
    expect(pageHas("To review")).toBe(true);
    expect(pageHas("Nothing new")).toBe(false);
  });

  it("opens a panel with the lines grouped failed first, each with a Fine button", async () => {
    await openPanel();
    const panel = text(document.body);
    expect(panel).toContain("Sazed on its own");
    expect(panel).toContain("Today and yesterday. Fine marks a line as seen.");
    expect(panel.indexOf("Failed")).toBeLessThan(panel.indexOf("Done on its own"));
    expect(fineButton()).not.toBeNull();
    expect(document.body.querySelector('button[aria-label="Fine: Morning brief failed"]')).not.toBeNull();
  });

  it("marks the line fine at once, before the POST answers", async () => {
    await openPanel();
    press(fineButton()!);

    expect(fineButton()).toBeNull();
    expect(finePosts().map(([path]) => path)).toEqual(["/record/lines/record%3A1/fine"]);
    expect(pageHas(BRIEF_TITLE)).toBe(false);
    expect(pageHas("1 failed")).toBe(true);
    expect(alert()).toBeNull();
  });

  it("keeps the mark once the POST succeeds", async () => {
    await openPanel();
    press(fineButton()!);
    finePost.resolve({ id: "record:1", verdict: "fine", verdict_at: "2026-12-10T15:00:00Z", changed: true });
    await settle();

    expect(fineButton()).toBeNull();
    expect(alert()).toBeNull();
    expect(pageHas("1 failed")).toBe(true);
  });

  it("puts the line back and warns when the POST fails", async () => {
    await openPanel();
    press(fineButton()!);
    expect(fineButton()).toBeNull();

    finePost.reject(new Error("HTTP 500"));
    await settle();

    expect(fineButton()).not.toBeNull();
    expect(pageHas(BRIEF_TITLE)).toBe(true);
    expect(text(alert())).toContain("Couldn't mark that as fine.");
  });
});
