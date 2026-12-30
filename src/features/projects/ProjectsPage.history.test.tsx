// @vitest-environment happy-dom
import { act } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { startSessionSync } from "@/features/chat/openSession";
import { useChatStore } from "@/store/chatStore";

vi.mock("@/api/client", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/api/client")>()),
  apiFetch: vi.fn(() => new Promise(() => undefined)),
}));

vi.mock("@/api/projects", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/api/projects")>()),
  getProject: vi.fn(),
  listProjects: vi.fn(),
}));

vi.mock("@/api/projectMap", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/api/projectMap")>()),
  getProjectMap: vi.fn(),
}));

vi.mock("@/api/plans", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/api/plans")>()),
  listPlans: vi.fn(() => Promise.resolve([])),
}));

vi.mock("@/api/backlog", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/api/backlog")>()),
  getBacklogItem: vi.fn(),
  getItemCard: vi.fn(() => new Promise(() => undefined)),
  listBacklog: vi.fn(() => Promise.resolve([])),
}));

import { getBacklogItem } from "@/api/backlog";
import { getProjectMap } from "@/api/projectMap";
import { getProject, listProjects } from "@/api/projects";
import { useNavStore } from "@/store/navStore";

import { PROJECT, WHAT, backlogItem, trail, without } from "./map/mapFixtures";
import {
  PHONE,
  advance,
  backButton,
  box,
  button,
  buttons,
  cardSheet,
  cardSheetTitle,
  closeButton,
  escape,
  installHarness,
  nameOf,
  pageText,
  panel,
  panelTitle,
  phoneBack,
  poll,
  press,
  reload,
  render,
  road,
  roadStep,
  row,
  useWidth,
} from "./map/mapHarness";
import { ProjectsPage } from "./ProjectsPage";

const WIDE = 1440;
const openProject = () => useNavStore.getState().open["work:projects"]?.id;

async function load() {
  await render(<ProjectsPage />);
  await advance(500);
}

async function arrive() {
  await load();
  await act(async () => useNavStore.getState().openItem({ kind: "project", id: "trail-map" }));
  await advance(500);
}

async function partThenStep() {
  await press(box(WHAT.place));
  await press(row("Open the gate"));
}

function expectDrawing() {
  expect(openProject()).toBe("trail-map");
  expect(road()).not.toBeNull();
}

function expectProjects() {
  expect(openProject()).toBeUndefined();
  expect(road()).toBeNull();
  expect(panel()).toBeNull();
  expect(buttons().map(nameOf)).toContain("New project");
}

installHarness();

beforeEach(() => {
  vi.mocked(listProjects).mockReset().mockResolvedValue([PROJECT]);
  vi.mocked(getProject).mockReset().mockResolvedValue(PROJECT);
  vi.mocked(getProjectMap).mockReset().mockResolvedValue(trail());
  vi.mocked(getBacklogItem).mockReset().mockImplementation((id) => Promise.resolve(backlogItem(id)));
});

describe("leaving with a panel open", () => {
  useWidth(WIDE);

  async function leave(name: string) {
    await arrive();
    await partThenStep();
    await press(button(name));
    await advance(2000);
  }

  it("goes to the projects once by the back chevron, and stays there", async () => {
    await leave("Back to projects");
    expectProjects();

    await phoneBack();
    expectProjects();
  });

  it.each([
    ["As lists", () => expect(pageText()).toContain("Paint the waymarks")],
    ["Edit", () => expect(document.querySelector('section[aria-label="Project details"]')).not.toBeNull()],
  ])("goes once by %s, stays, and leaves the project on one Back", async (name, arrived) => {
    await leave(name);
    arrived();
    expect(panel()).toBeNull();
    expect(road()).toBeNull();
    expect(openProject()).toBe("trail-map");

    await phoneBack();
    expectProjects();
  });
});

describe.each([PHONE, WIDE])("the phone's Back at %i px", (width) => {
  useWidth(width);

  it("goes one panel back, then closes the panel, then leaves the project", async () => {
    await arrive();
    await partThenStep();

    await phoneBack();
    expectDrawing();
    expect(panelTitle()).toBe("Places");

    await phoneBack();
    expectDrawing();
    expect(panel()).toBeNull();

    await phoneBack();
    expectProjects();
  });

  it("closes a card first, then the panel it was opened from, then leaves", async () => {
    await arrive();
    await press(roadStep("Open the gate"));
    await press(row("Draw the gate hinge"));
    expect(cardSheetTitle()).toBe("Sheet for aaaa0001");

    await phoneBack();
    expect(cardSheet()).toBeNull();
    expect(panelTitle()).toBe("Open the gate");

    await phoneBack();
    expectDrawing();
    expect(panel()).toBeNull();

    await phoneBack();
    expectProjects();
  });

  it("counts the panel's own Back as one of those steps", async () => {
    await arrive();
    await partThenStep();
    await press(backButton()!);
    expect(panelTitle()).toBe("Places");

    await phoneBack();
    expectDrawing();
    expect(panel()).toBeNull();

    await phoneBack();
    expectProjects();
  });

  it.each([
    ["the close button", async () => press(closeButton())],
    ["Escape", escape],
  ])("leaves the project on one Back after the panel was closed with %s", async (_how, close) => {
    await arrive();
    await partThenStep();
    await close();
    expectDrawing();
    expect(panel()).toBeNull();

    await phoneBack();
    expectProjects();
  });
});

describe.each([PHONE, WIDE])("an open step that goes on a poll at %i px", (width) => {
  useWidth(width);

  async function dropGate() {
    vi.mocked(getProjectMap).mockResolvedValue(without("gate"));
    await poll();
  }

  it("closes the panel opened from the road, and one Back leaves", async () => {
    await arrive();
    await press(roadStep("Open the gate"));
    await dropGate();
    expectDrawing();
    expect(panel()).toBeNull();

    await phoneBack();
    expectProjects();
  });

  it("steps back to the part it was opened from, which Back then closes", async () => {
    await arrive();
    await partThenStep();
    await dropGate();
    expectDrawing();
    expect(panelTitle()).toBe("Places");

    await phoneBack();
    expectDrawing();
    expect(panel()).toBeNull();

    await phoneBack();
    expectProjects();
  });

  it("leaves its open card up, and Back closes the card then leaves", async () => {
    await arrive();
    await press(roadStep("Open the gate"));
    await press(row("Draw the gate hinge"));
    await dropGate();
    expectDrawing();
    expect(cardSheetTitle()).toBe("Sheet for aaaa0001");
    expect(panel()).toBeNull();

    await phoneBack();
    expectDrawing();
    expect(cardSheet()).toBeNull();
    expect(panel()).toBeNull();

    await phoneBack();
    expectProjects();
  });

  it("leaves its open card up over the part, and Back goes card, part, project", async () => {
    await arrive();
    await partThenStep();
    await press(row("Draw the gate hinge"));
    await dropGate();
    expect(cardSheetTitle()).toBe("Sheet for aaaa0001");

    await phoneBack();
    expectDrawing();
    expect(cardSheet()).toBeNull();
    expect(panelTitle()).toBe("Places");

    await phoneBack();
    expectDrawing();
    expect(panel()).toBeNull();

    await phoneBack();
    expectProjects();
  });
});

describe.each([PHONE, WIDE])("after a reload with a panel open at %i px", (width) => {
  useWidth(width);

  async function reloadWithAPanelOpen() {
    await arrive();
    await partThenStep();
    reload();
    await load();
    expectDrawing();
    for (let shown = 0; shown < 2 && panel(); shown++) await phoneBack();
    expectDrawing();
    expect(panel()).toBeNull();
  }

  it("leaves no Back that does nothing", async () => {
    await reloadWithAPanelOpen();

    await phoneBack();
    expectProjects();
  });

  it("still closes a newly opened panel on Back, then leaves", async () => {
    await reloadWithAPanelOpen();
    await press(box(WHAT.signs));
    expect(panelTitle()).toBe("Signs");

    await phoneBack();
    expectDrawing();
    expect(panel()).toBeNull();

    await phoneBack();
    expectProjects();
  });
});

describe.each([PHONE, WIDE])("Chat naming its conversation while a panel is open at %i px", (width) => {
  useWidth(width);
  const chat = useChatStore.getInitialState();
  let stop = () => {};

  function syncChat(sessionId: string | null) {
    useChatStore.setState({ ...chat, sessionId, loadCurrent: vi.fn(), loadSession: vi.fn() }, true);
    stop = startSessionSync();
  }

  async function loadLandsAs(id: string) {
    await act(async () => useChatStore.setState({ sessionId: id }));
    await advance(500);
    expect(useNavStore.getState().open["chat:conversation"]?.id).toBe(id);
  }

  afterEach(() => {
    stop();
    useChatStore.setState(chat, true);
  });

  it.each([
    ["one panel", async () => press(box(WHAT.place))],
    ["two panels", partThenStep],
  ])("leaves the project on one Back after closing %s", async (_depth, open) => {
    syncChat("chat-1");
    await arrive();
    await open();
    await loadLandsAs("chat-2");
    await press(closeButton());
    expectDrawing();
    expect(panel()).toBeNull();

    await phoneBack();
    expectProjects();
  });

  it("does the same after a reload with the panel open", async () => {
    syncChat("chat-1");
    await arrive();
    await press(box(WHAT.place));
    stop();
    reload();
    syncChat(null);
    await load();
    await loadLandsAs("chat-2");
    if (panel()) await press(closeButton());
    expectDrawing();
    expect(panel()).toBeNull();

    await phoneBack();
    expectProjects();
  });
});
