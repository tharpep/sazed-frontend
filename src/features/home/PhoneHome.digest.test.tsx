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

import { ApiError, apiFetch } from "@/api/client";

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
const FINE_RUN = "Fine: Morning brief failed";
const FILED_PATH = "/record/lines/record%3A1/fine";
const RUN_PATH = "/record/lines/run%3Ar1/fine";
const BRIEF_TITLE = "1 done on its own · 1 failed";

const WAITING: DigestLine = {
  ...FILED,
  id: "record:2",
  kind: "asked",
  at: "2026-12-10T12:00:00Z",
  who: "Weekly map check",
  tool: "restart_container",
  effect: null,
  outcome: "waiting",
};

interface Deferred<T> {
  promise: Promise<T>;
  resolve: (value: T) => void;
  reject: (error: Error) => void;
}

function deferred<T>(): Deferred<T> {
  const d = {} as Deferred<T>;
  d.promise = new Promise<T>((resolve, reject) => Object.assign(d, { resolve, reject }));
  return d;
}

let host: HTMLDivElement;
let root: Root;
let server: Digest;
let heldDigest: Deferred<Digest> | null;
let finePosts: Map<string, Deferred<unknown>>;

function route(path: string, options?: RequestInit): Promise<unknown> {
  if (path.startsWith("/record/digest")) {
    if (!heldDigest) return Promise.resolve(structuredClone(server));
    const held = heldDigest;
    heldDigest = null;
    return held.promise;
  }
  if (options?.method === "POST" && path.startsWith("/record/lines/")) {
    const post = deferred<unknown>();
    finePosts.set(path, post);
    return post.promise;
  }
  if (path === "/board/command") {
    return Promise.resolve({ needs: [], working: [], done: { succeeded: 0, failed: 0, latest: [], window_hours: 24 }, sessions: [] });
  }
  if (path === "/board") return Promise.resolve({ cards: [] });
  if (path === "/activity/summary") return Promise.resolve({ now: { confirmations_pending: 0, held_pending: 0, approvals_pending: 0 } });
  if (path.startsWith("/approvals")) return Promise.resolve({ approvals: [] });
  return Promise.reject(new Error(`unmocked ${path}`));
}

function serve(lines: DigestLine[], over: Partial<Digest> = {}) {
  server = { ...DIGEST, lines, unreviewed: lines.filter((l) => l.verdict === null && l.outcome !== "waiting").length, ...over };
}

function serverMarks(id: string) {
  server = {
    ...server,
    lines: server.lines.map((l) => (l.id === id ? { ...l, verdict: "fine" } : l)),
    unreviewed: server.unreviewed - 1,
  };
}

function holdNextDigest(): Deferred<Digest> {
  heldDigest = deferred<Digest>();
  return heldDigest;
}

const settle = () => act(async () => void (await new Promise((r) => setTimeout(r, 0))));

const text = (el: Element | null) => el?.textContent ?? "";
const digestGets = () => vi.mocked(apiFetch).mock.calls.filter(([path]) => path.startsWith("/record/digest")).length;
const postedPaths = () => vi.mocked(apiFetch).mock.calls.filter(([, o]) => o?.method === "POST").map(([path]) => path);
const panel = () => document.body.querySelector('[role="dialog"]');
const fineButton = (label = FINE_FILED) => document.body.querySelector<HTMLButtonElement>(`button[aria-label="${label}"]`);
const alert = () => document.body.querySelector('[role="alert"]');
const pageHas = (words: string) => text(host).includes(words);
const marked = () => [...(panel()?.querySelectorAll('[role="status"]') ?? [])].filter((el) => text(el).trim() === "Fine");

function press(el: Element) {
  act(() => el.dispatchEvent(new MouseEvent("click", { bubbles: true })));
}

function poll() {
  act(() => void document.dispatchEvent(new Event("visibilitychange")));
}

async function finishFine(path: string, id: string) {
  serverMarks(id);
  finePosts.get(path)!.resolve({ id, verdict: "fine", verdict_at: "2026-12-10T15:00:00Z", changed: true });
  await settle();
}

async function failFine(path: string, error: Error) {
  finePosts.get(path)!.reject(error);
  await settle();
}

async function openHome() {
  act(() => root.render(<PhoneHome />));
  await settle();
}

async function openPanel() {
  await openHome();
  const row = [...host.querySelectorAll("button")].find((b) => text(b).includes(BRIEF_TITLE));
  expect(row, "the digest row on Home").toBeTruthy();
  press(row!);
  await settle();
}

beforeEach(() => {
  serve([FILED, FAILED_RUN]);
  heldDigest = null;
  finePosts = new Map();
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
    await openHome();
    expect(pageHas(BRIEF_TITLE)).toBe(true);
    expect(pageHas("Morning brief failed")).toBe(true);
    expect(pageHas("To review")).toBe(true);
    expect(pageHas("Nothing new")).toBe(false);
  });

  it("opens a panel with the lines grouped failed, asked, then done, each with a Fine button where it can take one", async () => {
    serve([FILED, FAILED_RUN, { ...WAITING, outcome: "approved" }]);
    await openHome();
    press([...host.querySelectorAll("button")].find((b) => text(b).includes("1 done on its own · 1 asked · 1 failed"))!);
    await settle();

    const inPanel = text(panel());
    expect(inPanel).toContain("Sazed on its own");
    expect(inPanel).toContain("Today and yesterday. Fine marks a line as seen.");
    const order = ["Failed", "Asked", "Done on its own"].map((heading) => inPanel.indexOf(heading));
    expect(order.every((at) => at >= 0)).toBe(true);
    expect(order).toEqual([...order].sort((a, b) => a - b));
    expect(fineButton()).not.toBeNull();
    expect(fineButton(FINE_RUN)).not.toBeNull();
  });

  it("offers no Fine button on an ask still waiting (guard pin)", async () => {
    serve([FILED, FAILED_RUN, WAITING]);
    await openPanel();

    expect(text(panel())).toContain("Weekly map check · waiting for you above");
    expect(fineButton("Fine: Asked to run restart_container")).toBeNull();
    expect(fineButton()).not.toBeNull();
  });

  it("marks the line fine at once, before the POST answers", async () => {
    await openPanel();
    press(fineButton()!);

    expect(fineButton()).toBeNull();
    expect(postedPaths()).toEqual([FILED_PATH]);
    expect(pageHas(BRIEF_TITLE)).toBe(false);
    expect(pageHas("1 failed")).toBe(true);
    expect(alert()).toBeNull();
  });

  it("announces a marked line as a muted Fine in a status element", async () => {
    await openPanel();
    expect(marked()).toHaveLength(0);

    press(fineButton()!);
    expect(marked()).toHaveLength(1);
    expect(fineButton()).toBeNull();
  });

  it("keeps the mark once the POST succeeds", async () => {
    await openPanel();
    press(fineButton()!);
    await finishFine(FILED_PATH, "record:1");

    expect(fineButton()).toBeNull();
    expect(alert()).toBeNull();
    expect(pageHas("1 failed")).toBe(true);
  });

  it("puts the line back and warns when the POST fails", async () => {
    await openPanel();
    press(fineButton()!);
    expect(fineButton()).toBeNull();

    await failFine(FILED_PATH, new Error("HTTP 500"));

    expect(fineButton()).not.toBeNull();
    expect(pageHas(BRIEF_TITLE)).toBe(true);
    expect(text(alert())).toContain("Couldn't mark that as fine.");
  });

  it("reverts only the line whose POST failed when two taps are in flight (guard pin)", async () => {
    await openPanel();
    press(fineButton()!);
    press(fineButton(FINE_RUN)!);
    expect(fineButton()).toBeNull();
    expect(fineButton(FINE_RUN)).toBeNull();

    await failFine(FILED_PATH, new Error("HTTP 500"));
    await finishFine(RUN_PATH, "run:r1");

    expect(fineButton()).not.toBeNull();
    expect(fineButton(FINE_RUN)).toBeNull();
    expect(pageHas("1 done on its own")).toBe(true);
    expect(pageHas(BRIEF_TITLE)).toBe(false);
  });
});

describe("PhoneHome digest polling", () => {
  it("ignores a poll that was sent before the tap and lands after the POST succeeded", async () => {
    await openPanel();
    const old = holdNextDigest();
    poll();
    press(fineButton()!);
    await finishFine(FILED_PATH, "record:1");
    expect(fineButton()).toBeNull();

    old.resolve(structuredClone(DIGEST));
    await settle();

    expect(fineButton()).toBeNull();
    expect(pageHas(BRIEF_TITLE)).toBe(false);
    expect(pageHas("1 failed")).toBe(true);
  });

  it("ignores a poll that lands while the POST is in flight (guard pin)", async () => {
    await openPanel();
    const midway = holdNextDigest();
    press(fineButton()!);
    poll();

    midway.resolve(structuredClone(DIGEST));
    await settle();
    expect(fineButton()).toBeNull();
    expect(pageHas(BRIEF_TITLE)).toBe(false);

    await finishFine(FILED_PATH, "record:1");
    expect(fineButton()).toBeNull();
    expect(pageHas(BRIEF_TITLE)).toBe(false);
  });
});

describe("PhoneHome digest conflicts", () => {
  it.each([
    [409, "Sazed is still running it."],
    [404, "That line is gone."],
  ])("says why and reloads the digest once after a %i", async (status, lead) => {
    await openPanel();
    press(fineButton()!);
    const before = digestGets();
    serverMarks("record:1");

    await failFine(FILED_PATH, new ApiError(`HTTP ${status}`, status));

    const warning = text(alert());
    expect(warning).toContain(lead);
    expect(warning).not.toContain("didn't answer");
    expect(digestGets()).toBe(before + 1);
    expect(fineButton()).toBeNull();
  });

  it("does not reload the digest after a failure that is not a conflict (guard pin)", async () => {
    await openPanel();
    press(fineButton()!);
    const before = digestGets();

    await failFine(FILED_PATH, new ApiError("HTTP 500", 500));

    expect(text(alert())).toContain("Couldn't mark that as fine.");
    expect(digestGets()).toBe(before);
  });

  it("reloads only once every mark has settled", async () => {
    await openPanel();
    press(fineButton()!);
    press(fineButton(FINE_RUN)!);
    const before = digestGets();

    await failFine(FILED_PATH, new ApiError("HTTP 409", 409));
    expect(digestGets()).toBe(before);

    await finishFine(RUN_PATH, "run:r1");
    expect(digestGets()).toBe(before + 1);
  });
});

describe("PhoneHome digest count", () => {
  const MARKED_FILED: DigestLine = { ...FILED, verdict: "fine" };
  const MARKED_RUN: DigestLine = { ...FAILED_RUN, verdict: "fine" };

  it("shows the row as N to review when the server counts unreviewed lines but every sent line is marked", async () => {
    serve([MARKED_FILED, MARKED_RUN], { unreviewed: 3, omitted: 1 });
    await openHome();

    expect(pageHas("3 to review")).toBe(true);
    expect(pageHas("Nothing new")).toBe(false);
  });

  it("hides the row and says nothing is new when the server counts none, whatever the lines hold (guard pin)", async () => {
    serve([FILED, FAILED_RUN], { unreviewed: 0 });
    await openHome();

    expect(pageHas("To review")).toBe(false);
    expect(pageHas("Nothing new")).toBe(true);
  });
});
