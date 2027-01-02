// @vitest-environment happy-dom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/api/sessions", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/api/sessions")>()),
  getSession: vi.fn(),
}));
vi.mock("@/api/backlog", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/api/backlog")>()),
  planWrite: vi.fn(),
}));
vi.mock("@/lib/liveStream", () => ({ listen: () => () => undefined, isConnected: () => false }));

import { planWrite, type BacklogItem } from "@/api/backlog";
import { ApiError } from "@/api/client";
import type { ProjectCard } from "@/api/projects";
import { getSession, type SessionDetail } from "@/api/sessions";

import { BacklogSheet } from "./BacklogSheet";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const SENTENCE = "The jar list now sorts by expiry date.";
const SUMMARY = "Jars come out in any order today.";
const PR = "https://example.invalid/pulls/12";
const RESULT = { changed: SENTENCE, checks: ["Open the jar list"], before: null, after: null, at: "2030-06-01T00:12:00Z" };

let host: HTMLDivElement;
let root: Root;
let sessions = 0;
let sid = "";

beforeEach(() => {
  sid = `session-${++sessions}`;
  vi.mocked(getSession).mockReset().mockResolvedValue(detail());
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
});

const toolStep = (minute: string, seq: number, target: string) => ({
  ts: seq,
  at: `2030-06-01T00:${minute}:00Z`,
  seq,
  kind: "tool",
  tool: "Read",
  target,
  text: "",
  error: false,
});

const STEPS = [toolStep("01", 1, "jars.py"), toolStep("04", 2, "sort.py"), toolStep("12", 3, "shelf.py")];

function detail(main = STEPS, helper: typeof STEPS = []): SessionDetail {
  const agent = (agent_id: string | null, steps: typeof STEPS) => ({ agent_id, agent_type: null, state: "done", first_at: null, last_at: null, steps });
  return {
    session_id: sid,
    status: "ended",
    started_at: "2030-06-01T00:00:00Z",
    last_heard_at: "2030-06-01T03:00:00Z",
    agents: [agent(null, main), ...(helper.length ? [agent("h1", helper)] : [])],
    main_steps: main.length,
  } as unknown as SessionDetail;
}

const item = (over: Partial<BacklogItem> = {}): BacklogItem => ({
  id: "c1",
  type: "idea",
  status: "done",
  title: "Sort the jars",
  summary: SUMMARY,
  why: "",
  repos: [],
  effort: null,
  impact: null,
  sources: [],
  source: "console",
  note: null,
  job_id: null,
  job_status: null,
  job_meta: null,
  rank: null,
  created_at: "2030-05-01T00:00:00Z",
  updated_at: "2030-06-01T00:00:00Z",
  decided_at: null,
  ...over,
});

const card = (over: Record<string, unknown> = {}): ProjectCard =>
  ({
    id: "item:c1",
    kind: "item",
    title: "Sort the jars",
    stage: "done",
    next: "Done",
    pr_url: null,
    plan_id: null,
    session_link: { session: "jar session", branch: null, pr_repo: null, pr_number: null, session_id: sid, session_status: "ended" },
    result: RESULT,
    ...over,
  }) as unknown as ProjectCard;

async function open(of: ProjectCard, shown: BacklogItem = item()) {
  const nothing = () => undefined;
  await act(async () => {
    root.render(
      <BacklogSheet item={shown} card={of} rankedCount={0} onClose={nothing} onChanged={nothing} onOpenJob={nothing} onCardChanged={nothing} />,
    );
  });
  await act(async () => undefined);
}

const panel = () => document.body.querySelector<HTMLElement>('[data-slot="detail-panel"]')!;
const said = () => panel().textContent ?? "";
const at = (words: string) => {
  const found = said().indexOf(words);
  expect(found, `the sheet says ${words}`).toBeGreaterThanOrEqual(0);
  return found;
};
const footer = () => [...panel().querySelectorAll<HTMLElement>("footer a, footer button")];
const footerWords = () => footer().map((el) => el.textContent);
const pullRequest = () => [...panel().querySelectorAll("a")].find((a) => a.textContent === "Open the pull request");
const howItWent = () => [...panel().querySelectorAll<HTMLElement>("button[aria-expanded]")].find((b) => b.textContent?.includes("How it went"));

describe("a card's sheet with a result", () => {
  it("looks as before for a done card with no result key", async () => {
    const old = card();
    delete (old as unknown as Record<string, unknown>).result;
    await open(old);
    expect(said()).toContain(SUMMARY);
    expect(said()).not.toContain(SENTENCE);
    expect(said()).not.toContain("Check it");
    expect(said()).not.toContain("How it went");
    expect(footerWords()).toEqual(["Restore"]);
  });

  it("puts what changed first, then how it went, then the rest", async () => {
    await open(card());
    expect(getSession).toHaveBeenCalledWith(sid);
    expect(at(SENTENCE)).toBeLessThan(at("Check it"));
    expect(at("Check it")).toBeLessThan(at("How it went"));
    expect(at("How it went")).toBeLessThan(at(SUMMARY));
  });

  it("counts the main steps and times them from the session's start to the last one", async () => {
    await open(card());
    expect(howItWent()!.textContent).toContain("3 steps in 12m");
    expect(said()).not.toContain("shelf.py");
    await act(async () => howItWent()!.click());
    expect(said()).toContain("Read shelf.py");
  });

  it.each([
    ["answers 404", new ApiError("no such session", 404)],
    ["fails", new Error("down")],
  ])("draws no How it went when the session %s", async (_, error) => {
    vi.mocked(getSession).mockRejectedValue(error);
    await open(card());
    expect(getSession).toHaveBeenCalledWith(sid);
    expect(said()).toContain(SENTENCE);
    expect(said()).not.toContain("How it went");
    expect(said()).not.toMatch(/no such session|down|Couldn't|no longer/);
  });

  it("draws no How it went when only a helper took steps", async () => {
    vi.mocked(getSession).mockResolvedValue(detail([], STEPS));
    await open(card());
    expect(getSession).toHaveBeenCalledWith(sid);
    expect(said()).toContain(SENTENCE);
    expect(said()).not.toContain("How it went");
  });

  it("draws no How it went for a card that is not done", async () => {
    await open(card({ stage: "doing", next: "In review" }), item({ status: "approved" }));
    expect(at(SENTENCE)).toBeLessThan(at(SUMMARY));
    expect(said()).not.toContain("How it went");
  });

  it("offers the pull request as a new tab, before Restore", async () => {
    await open(card({ pr_url: PR }));
    expect(footerWords()).toEqual(["Open the pull request", "Restore"]);
    expect(pullRequest()!.getAttribute("href")).toBe(PR);
    expect(pullRequest()!.getAttribute("target")).toBe("_blank");
  });

  it("offers the pull request a session linked to the card, when the card names none", async () => {
    await open(card(), item({ pr_repo: "owner/garden", pr_number: 7 }));
    expect(pullRequest()!.getAttribute("href")).toBe("https://github.com/owner/garden/pull/7");
  });

  it("offers no pull request link without a pr_url, or on a card still open", async () => {
    await open(card());
    expect(said()).toContain(SENTENCE);
    expect(pullRequest()).toBeUndefined();
    await open(card({ stage: "next", next: "Approve it", pr_url: PR }), item({ status: "new" }));
    expect(pullRequest()).toBeUndefined();
  });

  it("stays first above the plan, and leaves plan approval and dismiss where they were", async () => {
    await open(card({ stage: "needs_me", next: "Plan to approve", plan_approval: null, started: null }), item({ status: "new" }));
    const plan = panel().querySelector('section[aria-label="Plan"]')!;
    expect(at(SENTENCE)).toBeLessThan(at(SUMMARY));
    const sentence = [...panel().querySelectorAll("p")].find((p) => p.textContent === SENTENCE)!;
    expect(sentence.compareDocumentPosition(plan) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect([...plan.querySelectorAll("button")].map((b) => b.textContent)).toContain("Dismiss");
  });

  it("keeps the sentence when approving the plan answers with a card that lacks it", async () => {
    const of = card({ stage: "needs_me", next: "Plan to approve", plan_approval: null, started: null });
    vi.mocked(planWrite).mockResolvedValue({ card: { ...of, result: undefined }, error: null });
    await open(of, item({ status: "new" }));
    await act(async () => [...panel().querySelectorAll("button")].find((b) => /^Approve plan/.test(b.textContent ?? ""))!.click());
    expect(planWrite).toHaveBeenCalledWith("approve", "c1");
    expect(said()).toContain(SENTENCE);
  });

  it("keeps the approving form and its buttons on an open card", async () => {
    await open(card({ stage: "next", next: "Approve it" }), item({ status: "new" }));
    expect(footerWords()).toEqual(["Dismiss", "Approve"]);
    await act(async () => footer()[1].click());
    expect(footerWords()).toEqual(["Back", "Start the PR"]);
    expect(at(SENTENCE)).toBeLessThan(at("Repo for the PR"));
  });
});
