// @vitest-environment happy-dom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { ProjectCard } from "@/api/projects";
import type { Digest, DigestLine } from "@/api/record";

vi.mock("@/api/client", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/api/client")>()),
  apiFetch: vi.fn(),
  gatewayFetch: vi.fn(),
}));

import { ApiError, apiFetch, gatewayFetch } from "@/api/client";
import { PHONE_QUERY } from "@/hooks/useIsMobile";

import { HomePage } from "./HomePage";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const FILED: DigestLine = {
  id: "record:1",
  kind: "did",
  at: "2026-12-10T14:00:00Z",
  who: "Notes filer",
  tool: "vault_file_note",
  effect: "filed note groceries.md",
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

const DIGEST: Digest = {
  timezone: "Etc/UTC",
  start: "2026-12-09T00:00:00Z",
  end: "2026-12-11T00:00:00Z",
  lines: [FILED, FAILED_RUN],
  unreviewed: 2,
  omitted: 0,
};

const SHIPPED = {
  id: "item:1",
  title: "Search by meaning",
  stage: "done",
  next: "",
  rank: null,
  repo: null,
  done_at: "2026-12-10T11:00:00Z",
} as ProjectCard;

const FINE_FILED = "Fine: Filed note groceries.md";
const FINE_RUN = "Fine: Morning brief failed";
const FILED_PATH = "/record/lines/record%3A1/fine";
const RUN_PATH = "/record/lines/run%3Ar1/fine";
const BOTH = "Sazed did 2 things on its own, 1 failed";
const RUN_ONLY = "Sazed did 1 thing on its own, 1 failed";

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
let cards: ProjectCard[];
let digestDown: boolean;
let heldDigest: Deferred<Digest> | null;
let finePosts: Map<string, Deferred<unknown>>;

function route(path: string, options?: RequestInit): Promise<unknown> {
  if (path.startsWith("/record/digest")) {
    if (digestDown) return Promise.reject(new ApiError("HTTP 500", 500));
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
  const name = path.split("?")[0];
  const answers: Record<string, unknown> = {
    "/board/command": { needs: [], working: [], done: { succeeded: 0, failed: 0, latest: [], window_hours: 24 }, sessions: [] },
    "/board": { cards },
    "/board/projects": { projects: [] },
    "/approvals": { approvals: [] },
    "/jobs": { jobs: [] },
    "/activity/summary": { now: { confirmations_pending: 0 } },
    "/home/swaps": { swaps: [] },
    "/calendar/today": { events: [] },
    "/tasks/lists": { lists: [] },
    "/homelab/services": { services: [] },
    "/vault/notes": { notes: [] },
    "/routines": { routines: [] },
  };
  return name in answers ? Promise.resolve(answers[name]) : Promise.reject(new Error(`unmocked ${path}`));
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
const digestGets = () => vi.mocked(apiFetch).mock.calls.filter(([path]) => path.startsWith("/record/digest"));
const postedPaths = () => vi.mocked(apiFetch).mock.calls.filter(([, o]) => o?.method === "POST").map(([path]) => path);
const panel = () => document.body.querySelector('[role="dialog"]');
const fineButton = (label = FINE_FILED) => document.body.querySelector<HTMLButtonElement>(`button[aria-label="${label}"]`);
const alert = () => document.body.querySelector('[role="alert"]');
const pageHas = (words: string) => text(host).includes(words);
const marked = () => [...(panel()?.querySelectorAll('[role="status"]') ?? [])].filter((el) => text(el).trim() === "Fine");
const lastLine = (words: string) => [...host.querySelectorAll("button")].find((b) => text(b).includes(words)) ?? null;
const redIcon = () => host.querySelector("svg.text-err");

function press(el: Element) {
  act(() => void el.dispatchEvent(new MouseEvent("click", { bubbles: true })));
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
  act(() => root.render(<HomePage />));
  await settle();
}

async function openPanelFrom(words: string) {
  const row = lastLine(words);
  expect(row, `the "${words}" line on Home`).not.toBeNull();
  press(row!);
  await settle();
}

async function openPanel() {
  await openHome();
  await openPanelFrom(BOTH);
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-12-10T15:00:00Z"));
  localStorage.clear();
  serve([FILED, FAILED_RUN]);
  cards = [];
  digestDown = false;
  heldDigest = null;
  finePosts = new Map();
  vi.mocked(apiFetch).mockImplementation(route);
  vi.mocked(gatewayFetch).mockImplementation(route);
  window.matchMedia = ((query: string) => ({
    matches: query === PHONE_QUERY,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  })) as never;
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
  vi.useRealTimers();
  vi.mocked(apiFetch).mockReset();
  vi.mocked(gatewayFetch).mockReset();
});

describe("Home's last line with a digest", () => {
  it("says what Sazed did on its own, in the failed colour, when nothing else was missed", async () => {
    await openHome();

    expect(pageHas(BOTH)).toBe(true);
    expect(pageHas("In the last 24 hours")).toBe(true);
    expect(pageHas("Nothing new")).toBe(false);
    expect(redIcon()).not.toBeNull();
  });

  it("has no failed colour when nothing failed", async () => {
    serve([FILED]);
    await openHome();

    expect(pageHas("Sazed did 1 thing on its own")).toBe(true);
    expect(redIcon()).toBeNull();
  });

  it("says today and yesterday when a counted line is older than the last look", async () => {
    localStorage.setItem("sazed-home-last-looked", String(Date.parse("2026-12-10T13:30:00Z")));
    await openHome();

    expect(pageHas("Today and yesterday")).toBe(true);
    expect(pageHas("Since you last looked")).toBe(false);
  });

  it("keeps the words for a change that went live, and lists it above what Sazed did", async () => {
    cards = [SHIPPED];
    await openHome();

    expect(pageHas("1 change went live")).toBe(true);
    expect(pageHas("on its own")).toBe(false);
    await openPanelFrom("1 change went live");
    const inPanel = text(panel());
    expect(inPanel.indexOf("Went live")).toBeGreaterThanOrEqual(0);
    expect(inPanel.indexOf("Sazed on its own")).toBeGreaterThan(inPanel.indexOf("Went live"));
  });

  it("shows nothing of the digest until it has loaded", async () => {
    const first = holdNextDigest();
    await openHome();
    expect(pageHas("Nothing new")).toBe(true);
    expect(lastLine("Nothing new")).toBeNull();

    first.resolve(structuredClone(DIGEST));
    await settle();

    expect(pageHas(BOTH)).toBe(true);
  });

  it("keeps Nothing new and says the rest didn't load when the digest cannot be loaded", async () => {
    digestDown = true;
    await openHome();

    expect(pageHas("Nothing new")).toBe(true);
    expect(pageHas("What Sazed did on its own didn't load.")).toBe(true);
    expect(pageHas("In the last 24 hours")).toBe(false);
    expect(lastLine("Nothing new")).toBeNull();
    expect(redIcon()).toBeNull();
    expect(alert()).toBeNull();
  });

  it("leaves the second line alone when the digest cannot be loaded but a change went live", async () => {
    cards = [SHIPPED];
    digestDown = true;
    await openHome();

    expect(pageHas("1 change went live")).toBe(true);
    expect(pageHas("In the last 24 hours")).toBe(true);
    expect(pageHas("didn't load")).toBe(false);
  });

  it("asks for today and yesterday, and again when the tab becomes visible", async () => {
    await openHome();
    expect(digestGets().map(([path]) => path)).toEqual(["/record/digest?days=2"]);

    serve([FILED]);
    poll();
    await settle();

    expect(digestGets()).toHaveLength(2);
    expect(pageHas("Sazed did 1 thing on its own")).toBe(true);
  });
});

describe("Home digest panel", () => {
  it("groups the lines failed, asked, then done, each with a Fine button where it can take one", async () => {
    serve([FILED, FAILED_RUN, { ...WAITING, outcome: "approved" }]);
    await openHome();
    await openPanelFrom("Sazed did 3 things on its own, 1 failed");

    const inPanel = text(panel());
    expect(inPanel).toContain("Sazed on its own");
    expect(inPanel).toContain("Today and yesterday. Fine marks a line as seen.");
    const order = ["Failed", "Asked", "Done on its own"].map((heading) => inPanel.lastIndexOf(heading));
    expect(order.every((at) => at >= 0)).toBe(true);
    expect(order).toEqual([...order].sort((a, b) => a - b));
    expect(fineButton()).not.toBeNull();
    expect(fineButton(FINE_RUN)).not.toBeNull();
  });

  it("offers no Fine button on an ask still waiting", async () => {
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
    expect(pageHas(RUN_ONLY)).toBe(true);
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
    expect(pageHas(RUN_ONLY)).toBe(true);
  });

  it("puts the line back and warns when the POST fails", async () => {
    await openPanel();
    press(fineButton()!);
    expect(fineButton()).toBeNull();

    await failFine(FILED_PATH, new Error("HTTP 500"));

    expect(fineButton()).not.toBeNull();
    expect(pageHas(BOTH)).toBe(true);
    expect(text(alert())).toContain("Couldn't mark that as fine.");
  });

  it("drops the warning once the panel is opened again", async () => {
    await openPanel();
    press(fineButton()!);
    await failFine(FILED_PATH, new Error("HTTP 500"));

    press(panel()!.querySelector('button[aria-label="Close. Drag up for full height"]')!);
    await settle();
    await openPanelFrom(BOTH);

    expect(fineButton()).not.toBeNull();
    expect(alert()).toBeNull();
  });

  it("reverts only the line whose POST failed when two taps are in flight", async () => {
    await openPanel();
    press(fineButton()!);
    press(fineButton(FINE_RUN)!);
    expect(fineButton()).toBeNull();
    expect(fineButton(FINE_RUN)).toBeNull();

    await failFine(FILED_PATH, new Error("HTTP 500"));
    await finishFine(RUN_PATH, "run:r1");

    expect(fineButton()).not.toBeNull();
    expect(fineButton(FINE_RUN)).toBeNull();
    expect(pageHas("Sazed did 1 thing on its own")).toBe(true);
    expect(pageHas("1 failed")).toBe(false);
  });
});

describe("Home digest polling", () => {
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
    expect(pageHas(RUN_ONLY)).toBe(true);
  });

  it("ignores a poll that lands while the POST is in flight", async () => {
    await openPanel();
    const midway = holdNextDigest();
    press(fineButton()!);
    poll();

    midway.resolve(structuredClone(DIGEST));
    await settle();
    expect(fineButton()).toBeNull();
    expect(pageHas(RUN_ONLY)).toBe(true);

    await finishFine(FILED_PATH, "record:1");
    expect(fineButton()).toBeNull();
    expect(pageHas(RUN_ONLY)).toBe(true);
  });
});

describe("Home digest conflicts", () => {
  it.each([
    [409, "Sazed is still running it."],
    [404, "That line is gone."],
  ])("says why and reloads the digest once after a %i", async (status, lead) => {
    await openPanel();
    press(fineButton()!);
    const before = digestGets().length;
    serverMarks("record:1");

    await failFine(FILED_PATH, new ApiError(`HTTP ${status}`, status));

    const warning = text(alert());
    expect(warning).toContain(lead);
    expect(warning).not.toContain("didn't answer");
    expect(digestGets()).toHaveLength(before + 1);
    expect(fineButton()).toBeNull();
  });

  it("does not reload the digest after a failure that is not a conflict", async () => {
    await openPanel();
    press(fineButton()!);
    const before = digestGets().length;

    await failFine(FILED_PATH, new ApiError("HTTP 500", 500));

    expect(text(alert())).toContain("Couldn't mark that as fine.");
    expect(digestGets()).toHaveLength(before);
  });

  it("reloads only once every mark has settled", async () => {
    await openPanel();
    press(fineButton()!);
    press(fineButton(FINE_RUN)!);
    const before = digestGets().length;

    await failFine(FILED_PATH, new ApiError("HTTP 409", 409));
    expect(digestGets()).toHaveLength(before);

    await finishFine(RUN_PATH, "run:r1");
    expect(digestGets()).toHaveLength(before + 1);
  });
});

describe("Home digest count", () => {
  it("counts what the server counts when every sent line is marked, and can still be opened", async () => {
    serve(
      [
        { ...FILED, verdict: "fine" },
        { ...FAILED_RUN, verdict: "fine" },
      ],
      { unreviewed: 3, omitted: 1 }
    );
    await openHome();

    expect(pageHas("Sazed did 3 things on its own")).toBe(true);
    expect(pageHas("Today and yesterday")).toBe(true);
    expect(pageHas("Nothing new")).toBe(false);
    await openPanelFrom("Sazed did 3 things on its own");
    expect(marked()).toHaveLength(2);
  });

  it("says nothing is new when the server counts none, whatever the lines hold", async () => {
    serve([FILED, FAILED_RUN], { unreviewed: 0 });
    await openHome();

    expect(pageHas("Nothing new")).toBe(true);
    expect(pageHas("on its own")).toBe(false);
    expect(lastLine("Nothing new")).not.toBeNull();
  });
});
