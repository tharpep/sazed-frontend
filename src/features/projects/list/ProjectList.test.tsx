// @vitest-environment happy-dom
import { act } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/api/client", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/api/client")>()),
  apiFetch: vi.fn(),
  gatewayFetch: vi.fn(() => new Promise(() => undefined)),
}));

import { ApiError, apiFetch, gatewayFetch } from "@/api/client";
import type { NextLine, Project, ProjectLines, Wait, Workstream, WorkstreamStatus } from "@/api/projects";
import { useNavStore } from "@/store/navStore";

import { PROJECT, wait } from "../map/mapFixtures";
import { PHONE, advance, button, buttons, clean, installHarness, nameOf, pageText, press, render, useWidth } from "../map/mapHarness";
import { ProjectsPage } from "../ProjectsPage";

const DOWN = new ApiError("down", 500);
const network = vi.fn(() => new Promise<Response>(() => undefined));

const nextLine = (over: Partial<NextLine> = {}): NextLine => ({
  text: "Hang the gate",
  act: "start",
  card_id: "item:c-next",
  workstream_id: null,
  since: null,
  ...over,
});

const LINES: ProjectLines = {
  group: "open",
  landed: { text: "Paint the shed", card_id: "item:c-landed", count: 3, from: "2026-12-23", to: "2026-12-30" },
  half: { text: "Stain the bench", card_id: "item:c-half", count: 1, moving: 0, state: "stopped", since: "2026-12-27" },
  next: nextLine(),
};

const project = (slug: string, lines: Partial<ProjectLines> = {}, over: Partial<Project> = {}): Project => ({
  ...PROJECT,
  id: slug,
  slug,
  title: `Project ${slug}`,
  workstreams: [],
  lines: { ...LINES, ...lines },
  ...over,
});

const bare = (slug: string, over: Partial<Project> = {}) => project(slug, {}, { lines: undefined, ...over });

const step = (position: number, status: WorkstreamStatus, state: Workstream["state"] = "open"): Workstream => ({
  ...PROJECT.workstreams[0],
  id: `w${position}`,
  position,
  status,
  state,
});

function serve(...answers: (Project[] | Error)[]) {
  let at = 0;
  vi.mocked(apiFetch).mockImplementation((path) => {
    if (path !== "/board/projects") return new Promise(() => undefined);
    const answer = answers[Math.min(at++, answers.length - 1)];
    return answer instanceof Error ? Promise.reject(answer) : Promise.resolve({ projects: structuredClone(answer) });
  });
}

async function mount(...answers: (Project[] | Error)[]) {
  serve(...answers);
  await render(<ProjectsPage />);
}

const row = (slug: string) => document.querySelector<HTMLElement>(`li[data-project="${slug}"]`)!;
const slugs = (within: ParentNode) => [...within.querySelectorAll("li[data-project]")].map((li) => li.getAttribute("data-project"));
const headings = () =>
  [...document.querySelectorAll<HTMLElement>("main h3, main button[aria-expanded]")].filter(
    (h) => !h.querySelector("button[aria-expanded]"),
  );
function groupOf(heading: HTMLElement) {
  let group = heading;
  while (group.parentElement && headings().filter((h) => group.parentElement!.contains(h)).length === 1) group = group.parentElement;
  return group;
}
const listing = () => headings().map((h) => [clean(h), slugs(groupOf(h))]);
const fold = (title: string) => button(new RegExp(`^${title}`));
const status = () => clean(document.querySelector('[role="status"]'));
const sentence = () => /(\d+ waits? for you|None wait for you), \d+ (is|are) moving\./.exec(pageText())?.[0] ?? null;
const openProject = () => useNavStore.getState().open["work:projects"]?.id;
const sheet = () => useNavStore.getState().sheet["work:projects"];
const squares = (slug: string) => [...row(slug).querySelectorAll("i[data-look]")].map((i) => i.getAttribute("data-look"));

function line(slug: string, label: "Landed" | "Half done" | "Next") {
  const mark = [...row(slug).querySelectorAll(".sr-only")].find((el) => el.textContent === `${label}: `)!;
  const words = mark.parentElement!;
  const cell = words.parentElement!;
  const note = [...cell.children].find((el) => el !== words && el.tagName === "SPAN" && !el.hasAttribute("aria-hidden"));
  return { cell, text: clean(words).slice(label.length + 2), note: clean(note), warm: !!note?.classList.contains("text-warn") };
}

async function back() {
  await act(async () => useNavStore.getState().closeItem("project"));
  await advance(500);
}

installHarness();

beforeEach(() => {
  vi.mocked(apiFetch).mockReset();
  vi.mocked(gatewayFetch).mockClear();
  network.mockClear();
  vi.setSystemTime(new Date("2026-12-30T12:00:00"));
  vi.stubGlobal("fetch", network);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("a row", () => {
  it("says what landed, what is half done and what is next", async () => {
    await mount([project("kite")]);
    expect(line("kite", "Landed")).toMatchObject({ text: "Paint the shed", note: "and 2 more · 30 Dec" });
    expect(line("kite", "Half done")).toMatchObject({ text: "Stain the bench", note: "stopped 27 Dec" });
    expect(line("kite", "Next")).toMatchObject({ text: "Hang the gate", note: "Start it, the plan has your yes" });
  });

  it("says when nothing landed and nothing is half done, with nothing there to press", async () => {
    await mount([project("kite", { landed: null, half: null })]);
    expect(clean(row("kite"))).toContain("Nothing finished yet");
    expect(clean(row("kite"))).toContain("Nothing half done");
    expect(buttons(row("kite")).map(nameOf)).toEqual([expect.stringMatching(/^Project kite/), expect.stringMatching(/^Next: /)]);
  });

  it("puts each act's words under its own project, warm only when it is yours", async () => {
    const cases: [string, string, boolean][] = [
      ["merge", "Merge it, waiting", true],
      ["answer", "Answer it", true],
      ["hand", "By hand, nobody else can", true],
      ["fix", "Fix it, stopped", false],
      ["resume", "Pick it up, stopped", false],
      ["wait", "Nothing to tap, it is moving", false],
      ["finish", "Everything is done", false],
      ["rehearse", "", false],
    ];
    await mount([...cases.map(([name]) => project(name, { next: nextLine({ act: name }) }))]);
    expect(cases.map(([name]) => [name, line(name, "Next").note, line(name, "Next").warm])).toEqual(cases);
    expect(line("rehearse", "Next")).toMatchObject({ text: "Hang the gate" });
  });
});

describe.each([PHONE, 1440])("what moved, on a row at %i px", (width) => {
  useWidth(width);

  const SINCE = "2026-12-29T14:10:00Z";
  const walked = [step(1, "done", "done"), step(2, "next")];
  const movedBy = (count: number, over: Partial<Project> = {}): Partial<Project> => ({
    workstreams: walked,
    moved: { since: SINCE, count },
    ...over,
  });
  const shown = (slug: string, over: Partial<Project>) => project(slug, { group: "stopped" }, over);
  const beside = (slug: string) => row(slug).querySelector('[role="img"]')!.parentElement!;
  const saying = (slug: string, words: string) =>
    [...row(slug).querySelectorAll<HTMLElement>("*")].reverse().find((el) => clean(el).includes(words))!;

  it("is a dot and the count beside the squares, said as since your last visit", async () => {
    await mount([shown("kite", movedBy(4)), shown("drum", movedBy(1))]);

    expect(clean(beside("kite"))).toContain("4 moved");
    expect(clean(beside("kite"))).toContain("since your last visit");
    expect(beside("kite").querySelector(".rounded-full.bg-ink")).not.toBeNull();
    expect(clean(beside("drum"))).toContain("1 moved");
    expect(squares("kite")).toEqual(["done", "open"]);
  });

  it("is in quiet ink", async () => {
    await mount([shown("kite", movedBy(4))]);
    const words = saying("kite", "4 moved");

    expect(words.closest(".text-muted-foreground, .text-ink-2")).not.toBeNull();
    expect(words.closest(".text-warn, .text-primary")).toBeNull();
  });

  it("is there for a project with no squares", async () => {
    await mount([shown("kite", { moved: { since: SINCE, count: 3 } })]);

    expect(clean(row("kite"))).toContain("3 moved");
  });

  it.each([
    ["Sazed says nothing moved", { moved: null }],
    ["an older Sazed does not say", {}],
  ] as [string, Partial<Project>][])("is not there at all when %s", async (_why, over) => {
    await mount([shown("kite", { workstreams: walked, ...over })]);

    expect(row("kite").textContent).not.toMatch(/\bmoved\b|since your last visit/i);
    expect(row("kite").querySelector(".rounded-full.bg-ink")).toBeNull();
    expect(squares("kite")).toEqual(["done", "open"]);
  });

  it("goes when the next read of the list no longer says it", async () => {
    await mount([shown("kite", movedBy(4))], [shown("kite", { workstreams: walked, moved: null })]);
    expect(clean(row("kite"))).toContain("4 moved");
    await advance(10_000);

    expect(row("kite").textContent).not.toContain("4 moved");
  });

  it("changes neither the order nor the groups", async () => {
    await mount([
      project("first", {}, { rank: 1 }),
      project("busy", {}, movedBy(9, { rank: 2 })),
      project("stuck", { group: "stopped" }, movedBy(2)),
      project("asleep", { group: "rest" }, movedBy(5, { tier: "parked" })),
    ]);

    expect(listing()).toEqual([
      ["Stopped half way", ["stuck"]],
      width === PHONE ? ["Nothing started 2", []] : ["Nothing started", ["first", "busy"]],
      ["Paused or parked 1", []],
    ]);
  });

  it("sends no look from the list", async () => {
    await mount([shown("kite", movedBy(4))]);
    await advance(10 * 60_000);

    expect(vi.mocked(apiFetch).mock.calls.filter(([path]) => String(path).endsWith("/look"))).toEqual([]);
  });
});

describe("the groups", () => {
  const all = [
    project("rest-moved", { group: "rest" }, { state: "paused", last_activity_at: "2026-12-29T10:00:00Z" }),
    project("open-late", {}, { rank: null }),
    project("stopped", { group: "stopped" }),
    project("moving", { group: "moving" }),
    project("you-second", { group: "you", next: nextLine({ act: "merge" }) }, { rank: 2 }),
    project("you-first", { group: "you", next: nextLine({ act: "answer" }) }, { rank: 1 }),
    project("open-early", {}, { rank: 3 }),
    project("rest-yours", { group: "rest", next: nextLine({ act: "hand" }) }, { tier: "parked" }),
    project("rest-older", { group: "rest" }, { tier: "parked", last_activity_at: "2026-12-01T10:00:00Z" }),
    project("finished", {}, { state: "done" }),
    project("given-up", {}, { state: "dropped" }),
  ];

  it("come in order, each holding what Sazed put there", async () => {
    await mount(all);
    await press(fold("Paused or parked"));
    expect(listing()).toEqual([
      ["Waiting for you", ["you-first", "you-second"]],
      ["Moving", ["moving"]],
      ["Stopped half way", ["stopped"]],
      ["Nothing started", ["open-early", "open-late"]],
      ["Paused or parked 3 1 waits for you", ["rest-yours", "rest-moved", "rest-older"]],
    ]);
  });

  describe("on a phone", () => {
    useWidth(PHONE);

    it("are headed by headings, the folds too", async () => {
      await mount(all);
      for (const title of ["Nothing started", "Paused or parked"]) {
        expect(fold(title).closest('h1, h2, h3, h4, h5, h6, [role="heading"]')).not.toBeNull();
      }
    });

    it("fold Nothing started too", async () => {
      await mount(all);
      expect(slugs(document)).toEqual(["you-first", "you-second", "moving", "stopped"]);
      expect(headings().slice(3).map((h) => [clean(h), h.getAttribute("aria-expanded")])).toEqual([
        ["Nothing started 2", "false"],
        ["Paused or parked 3 1 waits for you", "false"],
      ]);
      await press(fold("Nothing started"));
      expect(slugs(document)).toEqual(["you-first", "you-second", "moving", "stopped", "open-early", "open-late"]);
      expect(line("open-early", "Landed").note).toBe("+2 · 30 Dec");
    });
  });

  it.each<[number, number, string]>([
    [0, 0, "None wait for you, 0 are moving."],
    [1, 1, "1 waits for you, 1 is moving."],
    [2, 3, "2 wait for you, 3 are moving."],
  ])("are counted in the sentence at the top: %i for you, %i moving", async (you, moving, words) => {
    const some = (group: "you" | "moving", n: number) => Array.from({ length: n }, (_, i) => project(`${group}-${i}`, { group }));
    const parked = project("parked", { group: "rest", next: nextLine({ act: "merge" }) }, { tier: "parked" });
    await mount([...some("you", you), ...some("moving", moving), parked]);
    expect(sentence()).toBe(words);
  });
});

describe("what waits for you, as Sazed sends it", () => {
  const waits = (n: number, kind: Wait["kind"] = "merge") =>
    Array.from({ length: n }, (_, i) => wait({ kind, card_id: `item:${kind}-${i}`, title: `${kind} ${i}` }));
  const sending = (slug: string, sent: Wait[], lines: Partial<ProjectLines> = {}, over: Partial<Project> = {}) =>
    project(slug, lines, { waits: sent, ...over });
  const resting = (slug: string, sent: Wait[]) => sending(slug, sent, { group: "rest" }, { tier: "parked" });

  it("counts one thing, and no plans when there are none", async () => {
    await mount([sending("kite", waits(1), { group: "you" }), sending("oven", [], { group: "moving" })]);
    expect(pageText()).toContain("1 thing waits for you in 1 project, 1 project is moving.");
    expect(pageText()).not.toContain("to read");
  });

  it("counts things and not projects, leaving out the paused and parked", async () => {
    await mount([
      sending("you-a", [...waits(4), ...waits(2, "plan")], { group: "you" }),
      sending("you-b", waits(3, "answer"), { group: "you" }),
      sending("moving-a", waits(2, "hand"), { group: "moving" }),
      sending("moving-b", waits(1, "say"), { group: "moving" }),
      sending("moving-c", waits(6, "plan"), { group: "moving" }),
      sending("stopped", waits(2, "say"), { group: "stopped" }),
      sending("open", waits(1, "plan")),
      resting("parked", [...waits(5), ...waits(4, "plan")]),
    ]);
    expect(pageText()).toContain("12 things wait for you in 5 projects, 3 projects are moving. 9 plans to read.");
  });

  it("counts one plan in the singular", async () => {
    await mount([sending("kite", [...waits(2), ...waits(1, "plan")], { group: "you" }), sending("oven", [], { group: "moving" })]);
    expect(pageText()).toContain("2 things wait for you in 1 project, 1 project is moving. 1 plan to read.");
  });

  describe("on a phone", () => {
    useWidth(PHONE);

    it("is counted on the closed Nothing started fold", async () => {
      await mount([sending("kite", [...waits(1, "say"), ...waits(2, "plan")]), sending("oven", [], { group: "moving" })]);
      expect(headings().map(clean)).toContain("Nothing started 1 1 waits for you");
    });
  });

  const named = (slug: string, sent: Wait[]) =>
    sending(slug, sent, {
      group: "you",
      landed: null,
      half: null,
      next: nextLine({ act: "merge", card_id: "item:merge-0" }),
    });

  it("adds how many more wait than the one Next names, plans left out", async () => {
    await mount([named("kite", [...waits(4), ...waits(2, "plan")]), named("oven", [...waits(1), ...waits(3, "plan")])]);
    expect(clean(row("kite"))).toContain("and 3 more");
    expect(clean(row("oven"))).not.toMatch(/and \d+ more/);
  });

  it("adds nothing to a row when Sazed sends no waits", async () => {
    await mount([project("kite", { group: "you", landed: null, half: null, next: nextLine({ act: "merge" }) })]);
    expect(clean(row("kite"))).not.toMatch(/and \d+ more/);
  });

  it.each<[string, Wait[], Wait[]]>([
    ["1 waits for you", waits(1, "say"), waits(2, "plan")],
    ["3 wait for you", [...waits(2), ...waits(1, "plan")], waits(1, "say")],
  ])("keeps the fold's own amber count of things: %s", async (words, first, second) => {
    await mount([resting("kite", first), resting("oven", second), resting("drum", waits(1, "plan"))]);
    expect(clean(fold("Paused or parked"))).toBe(`Paused or parked 3 ${words}`);
    const amber = fold("Paused or parked").querySelector(".text-warn");
    expect(clean(amber)).toBe(words);
  });

  it("has no amber count on the fold for plans alone, or for what its Next line says", async () => {
    await mount([
      sending("kite", waits(2, "plan"), { group: "rest", next: nextLine({ act: "merge" }) }, { tier: "parked" }),
    ]);
    expect(clean(fold("Paused or parked"))).toBe("Paused or parked 1");
  });

  it.each<[string, Wait[]]>([
    ["1 thing waits for you", [...waits(1, "say"), ...waits(2, "plan")]],
    ["3 things wait for you", waits(3)],
  ])("says after a Next that is none of them: %s, in amber", async (words, sent) => {
    await mount([sending("kite", sent, { landed: null, half: null })]);
    const { cell } = line("kite", "Next");
    expect(clean(cell)).toMatch(new RegExp(`Start it, the plan has your yes.*${words}`));
    const said = [...cell.querySelectorAll(".text-warn")].map(clean).join(" ");
    expect(said).toContain(words);
  });

  it.each<[string, string, string]>([
    ["the wait on Next's card", "item:c-next", "since 10 Dec"],
    ["Next itself, with no wait on its card", "item:other", "since 22 Dec"],
  ])("dates Next by %s", async (_whose, card_id, date) => {
    const next = nextLine({ act: "merge", since: "2026-12-22" });
    await mount([sending("kite", [wait({ card_id, since: "2026-12-10T12:00:00Z" })], { group: "you", next })]);
    expect(line("kite", "Next").note).toContain(`Merge it, waiting ${date}`);
  });
});

describe("the squares", () => {
  const half = (moving: number): ProjectLines["half"] => ({ ...LINES.half!, moving, state: moving ? "moving" : "stopped" });

  it("show finished steps first, then each open step's state, and no dropped one", async () => {
    const steps = [
      step(1, "needs_me"),
      step(2, "done", "done"),
      step(3, "in_flight"),
      step(4, "needs_me", "dropped"),
      step(5, "blocked"),
      step(6, "done", "done"),
      step(7, "planned"),
    ];
    await mount([project("kite", { half: half(1) }, { workstreams: steps })]);
    expect(squares("kite")).toEqual(["done", "done", "yours", "open", "open", "open"]);
    expect(row("kite").querySelector('[role="img"]')!.getAttribute("aria-label")).toBe("2 of 6 steps done");
  });

  it.each<[string, number, Workstream[], string[]]>([
    ["the one step in flight", 1, [step(1, "in_flight"), step(2, "next")], ["moving", "open"]],
    ["the one in flight beside a dropped one", 1, [step(1, "in_flight"), step(2, "in_flight", "dropped")], ["moving"]],
    ["the one step in flight while nothing moves", 0, [step(1, "in_flight")], ["open"]],
    ["two steps in flight and one card moving", 1, [step(1, "in_flight"), step(2, "in_flight")], ["open", "open"]],
    ["two steps in flight and two cards moving", 2, [step(1, "in_flight"), step(2, "in_flight")], ["open", "open"]],
    ["no step in flight", 1, [step(1, "next")], ["open"]],
  ])("are blue only for the one step in flight when something moves: %s", async (_what, moving, workstreams, looks) => {
    await mount([project("kite", { half: half(moving) }, { workstreams })]);
    expect(squares("kite")).toEqual(looks);
  });

  it("are not blue when nothing is half done", async () => {
    await mount([project("kite", { half: null }, { workstreams: [step(1, "in_flight")] })]);
    expect(squares("kite")).toEqual(["open"]);
  });

  it("are not drawn for a project with no steps", async () => {
    await mount([project("kite")]);
    expect(row("kite").querySelector('[role="img"]')).toBeNull();
  });
});

describe("a tap", () => {
  it.each<["Landed" | "Half done" | "Next", string]>([
    ["Landed", "c-landed"],
    ["Half done", "c-half"],
    ["Next", "c-next"],
  ])("on %s opens that card's sheet, staying on the list", async (label, id) => {
    await mount([project("kite")]);
    await press(line("kite", label).cell);
    expect(sheet()).toEqual({ kind: "backlog", id });
    expect(openProject()).toBeUndefined();
  });

  it("on a job's card opens the job", async () => {
    await mount([project("kite", { next: nextLine({ act: "answer", card_id: "job:j7" }) })]);
    await press(line("kite", "Next").cell);
    expect(sheet()).toEqual({ kind: "job", id: "j7" });
  });

  it("on the name opens the project", async () => {
    await mount([project("kite")]);
    await press(button(/^Project kite/));
    expect(openProject()).toBe("kite");
    expect(sheet()).toBeUndefined();
  });

  it.each<[string, Partial<NextLine>]>([
    ["split", {}],
    ["split", { workstream_id: "w1" }],
    ["unpark", {}],
    ["close_step", { workstream_id: "w1" }],
    ["finish", {}],
  ])("on a Next of %s with no card %o opens the project", async (name, over) => {
    await mount([project("kite", { next: nextLine({ act: name, card_id: null, ...over }) })]);
    expect(line("kite", "Next").cell.tagName).toBe("BUTTON");
    await press(line("kite", "Next").cell);
    expect(openProject()).toBe("kite");
  });

  it("has nothing to land on while the next thing is only moving", async () => {
    await mount([project("kite", { next: nextLine({ act: "wait", card_id: null, text: "It is moving" }) })]);
    expect(line("kite", "Next").cell.tagName).not.toBe("BUTTON");
  });

  it("on a landed step, which has no card, is no button", async () => {
    await mount([project("kite", { landed: { text: "Dig the pond", card_id: null, count: 0, from: null, to: null } })]);
    expect(line("kite", "Landed")).toMatchObject({ text: "Dig the pond", note: "A step, no date kept" });
    expect(line("kite", "Landed").cell.tagName).not.toBe("BUTTON");
  });

  it("never writes, whatever is pressed, but to say a project was looked at", async () => {
    const acts = ["merge", "answer", "fix", "resume", "hand", "start", "plan", "ask", "close", "close_step", "split", "unpark", "finish"];
    await mount(acts.map((name) => project(name, { next: nextLine({ act: name }) })));
    for (const slug of acts) {
      for (const label of ["Landed", "Half done", "Next"] as const) {
        await press(line(slug, label).cell);
        await act(async () => useNavStore.getState().closeSheet());
      }
    }
    await press(button(/^Project merge/));
    const sent = [...vi.mocked(apiFetch).mock.calls, ...vi.mocked(gatewayFetch).mock.calls];
    expect(sent.length).toBeGreaterThan(1);
    const looked = ([path, options]: (typeof sent)[number]) => String(path).endsWith("/look") && options?.body === "{}";
    expect(sent.filter((call) => (call[1]?.method ?? "GET") !== "GET" && !looked(call))).toEqual([]);
    expect(network).not.toHaveBeenCalled();
  });
});

describe("an older Sazed that sends no lines", () => {
  it("shows the names and squares and claims nothing about them", async () => {
    await mount([bare("kite", { workstreams: [step(1, "done", "done")] })]);
    expect(squares("kite")).toEqual(["done"]);
    expect(sentence()).toBeNull();
    for (const claim of ["Landed", "Half done", "Next", "Nothing finished yet", "Nothing half done", "None wait"]) {
      expect(pageText()).not.toContain(claim);
    }
    await press(button(/^Project kite/));
    expect(openProject()).toBe("kite");
  });

  describe.each([PHONE, 1280])("at %i px", (width) => {
    useWidth(width);

    it("lists them in one plain group, unfolded, with paused and parked ones under Paused or parked", async () => {
      await mount([bare("kite"), bare("oven", { state: "paused" }), bare("drum", { tier: "parked" })]);
      expect(slugs(document)).toEqual(["kite"]);
      expect(pageText()).not.toMatch(/Waiting for you|Moving|Stopped half way|Nothing started/);
      await press(fold("Paused or parked"));
      const folded = document.getElementById(fold("Paused or parked").getAttribute("aria-controls")!)!;
      expect(slugs(folded).sort()).toEqual(["drum", "oven"]);
      expect(slugs(document).sort()).toEqual(["drum", "kite", "oven"]);
    });
  });
});

describe("a phone's half done line", () => {
  useWidth(PHONE);

  it.each<[string, Partial<NonNullable<ProjectLines["half"]>>, RegExp]>([
    ["moving", { moving: 1, state: "moving" }, /moving/i],
    ["also yours", { state: "yours" }, /waits? for you/i],
    ["stopped", {}, /stopped/i],
  ])("tells a screen reader it is %s", async (_what, over, state) => {
    await mount([project("kite", { group: "stopped", half: { ...LINES.half!, ...over } })]);
    const read = line("kite", "Half done").cell.parentElement!.cloneNode(true) as HTMLElement;
    read.querySelectorAll('[aria-hidden="true"]').forEach((el) => el.remove());
    const labels = [...read.querySelectorAll("[aria-label]")].map((el) => el.getAttribute("aria-label"));
    expect([clean(read), ...labels].join(" ")).toMatch(state);
  });
});

describe("loading", () => {
  it("says it is loading, not that there is nothing", async () => {
    vi.mocked(apiFetch).mockImplementation(() => new Promise(() => undefined));
    await render(<ProjectsPage />);
    expect(status()).toBe("Loading your projects");
    expect(pageText()).not.toContain("No projects yet");
    expect(sentence()).toBeNull();
  });

  it("says a first load failed, and Try again reads it", async () => {
    await mount(DOWN, DOWN, [project("kite")]);
    const alert = () => clean(document.querySelector('[role="alert"]'));
    expect(alert()).toContain("Couldn't load your projects.");
    expect(pageText()).not.toContain("No projects yet");
    await press(button("Try again"));
    expect(alert()).toContain("Couldn't load your projects.");
    await press(button("Try again"));
    expect(row("kite")).not.toBeNull();
    expect(document.querySelector('[role="alert"]')).toBeNull();
  });

  it("keeps the list after a failed refresh, dates it, and drops the warning once it reads again", async () => {
    await mount([project("kite", { group: "moving" })], DOWN);
    await advance(10_000);
    expect(status()).toMatch(/^Couldn't refresh/);
    expect(row("kite")).not.toBeNull();
    expect(sentence()).toBeNull();
    expect(document.querySelector('[role="alert"]')).toBeNull();

    await advance(300_000);
    expect(status()).toBe("Couldn't refresh. This is from 5 min ago.");

    serve([project("kite", { group: "moving" })]);
    await advance(10_000);
    expect(sentence()).toBe("None wait for you, 1 is moving.");
    expect(pageText()).not.toContain("Couldn't refresh");
  });
});

describe("a request that never answers", () => {
  const reads = () => vi.mocked(apiFetch).mock.calls.filter(([path]) => path === "/board/projects").length;
  let real: typeof apiFetch;

  beforeEach(async () => {
    real = (await vi.importActual<typeof import("@/api/client")>("@/api/client")).apiFetch;
    vi.stubEnv("DEV", false);
    network.mockImplementation(
      (...args: unknown[]) =>
        new Promise<Response>((_, reject) => {
          const signal = (args[1] as RequestInit | undefined)?.signal;
          signal?.addEventListener("abort", () => reject(signal.reason));
        }),
    );
    vi.spyOn(AbortSignal, "timeout").mockImplementation((ms) => {
      const gaveUp = new AbortController();
      setTimeout(() => gaveUp.abort(new DOMException("timed out", "TimeoutError")), ms);
      return gaveUp.signal;
    });
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    network.mockImplementation(() => new Promise<Response>(() => undefined));
  });

  it("ends a first load in the failure, and Try again still reads", async () => {
    vi.mocked(apiFetch).mockImplementation(real);
    await render(<ProjectsPage />);
    await advance(120_000);
    expect(clean(document.querySelector('[role="alert"]'))).toContain("Couldn't load your projects.");

    serve([project("kite")]);
    await press(button("Try again"));
    await advance(120_000);
    expect(row("kite")).not.toBeNull();
  });

  it("ends a refresh in the warning, with the list kept", async () => {
    vi.mocked(apiFetch).mockImplementation(real).mockResolvedValueOnce({ projects: [project("kite")] });
    await render(<ProjectsPage />);
    await advance(120_000);
    expect(status()).toMatch(/^Couldn't refresh\. This is from /);
    expect(row("kite")).not.toBeNull();
  });

  it("is not joined by a second one while it runs", async () => {
    let answer: (value: unknown) => void = () => undefined;
    vi.mocked(apiFetch).mockImplementation(() => new Promise((resolve) => (answer = resolve)));
    await render(<ProjectsPage />);
    await advance(9_000);
    await act(async () => {
      window.dispatchEvent(new Event("focus"));
      document.dispatchEvent(new Event("visibilitychange"));
    });
    await advance(1_000);
    expect(reads()).toBe(1);

    await act(async () => answer({ projects: [project("kite")] }));
    await advance(10_000);
    expect(reads()).toBe(2);
  });
});

describe("coming back to the list", () => {
  useWidth(PHONE);

  it("finds the folds and the place as they were left", async () => {
    await mount([project("kite"), project("oven", { group: "rest" }, { state: "paused" })]);
    await press(fold("Nothing started"));
    row("kite").closest<HTMLElement>(".overflow-y-auto")!.scrollTop = 240;
    await press(button(/^Project kite/));
    await back();

    expect(fold("Nothing started").getAttribute("aria-expanded")).toBe("true");
    expect(fold("Paused or parked").getAttribute("aria-expanded")).toBe("false");
    expect(row("kite").closest<HTMLElement>(".overflow-y-auto")!.scrollTop).toBe(240);
  });

  const place = () => row("oven").closest<HTMLElement>(".overflow-y-auto")!;

  it.each<[string, () => Promise<unknown>, () => Promise<unknown>]>([
    ["straight from the list", async () => undefined, async () => undefined],
    ["from a project opened off the list", () => press(button(/^Project oven/)), back],
  ])("finds them again after leaving the page %s", async (_how, before, after) => {
    await mount([project("oven", { group: "rest" }, { state: "paused" })]);
    await press(fold("Paused or parked"));
    await act(async () => {
      const scroller = place();
      scroller.scrollTop = 240;
      scroller.dispatchEvent(new Event("scroll"));
    });
    await before();
    await render(<div />);
    expect(row("oven")).toBeNull();
    await render(<ProjectsPage />);
    await advance(500);
    await after();

    expect(fold("Paused or parked").getAttribute("aria-expanded")).toBe("true");
    expect(place().scrollTop).toBe(240);
  });
});
