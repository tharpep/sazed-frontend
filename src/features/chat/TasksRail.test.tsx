// @vitest-environment happy-dom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/api/chat", () => ({ postMessageStream: vi.fn(async () => undefined), postEditMessageStream: vi.fn() }));

import { postMessageStream } from "@/api/chat";
import { useChatStore } from "@/store/chatStore";
import { useNavStore } from "@/store/navStore";

import { TWO_PANES } from "./chatLayout";
import { TasksPanel, type Tasks } from "./TasksRail";
import { command, doneJob, needsCard, waitingOnApproval, workingJob } from "./tasksFixtures";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let host: HTMLDivElement;
let root: Root;
const send = vi.fn(async () => undefined);
const realSend = useChatStore.getState().send;

beforeEach(() => {
  send.mockClear();
  vi.mocked(postMessageStream).mockClear();
  useChatStore.setState({ messages: [], earlierCount: 0, isStreaming: false, loadingSessionId: null, loadingCurrent: false, sessionId: null, controller: null, send });
  useNavStore.setState((s) => ({ view: { ...s.view, chat: "conversation" } }));
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
  vi.restoreAllMocks();
});

function show(tasks: Partial<Tasks>) {
  act(() => root.render(<TasksPanel tasks={{ command: null, error: false, reload: () => undefined, ...tasks }} />));
}

const approvalCard = () => host.querySelector('[aria-label="Approval needed"]');
const yes = () => [...approvalCard()!.querySelectorAll("button")].find((b) => b.textContent === "Yes")!;

const section = (name: string) => host.querySelector(`section[aria-label="${name}"]`);

describe("TasksPanel", () => {
  it("shows what waits on Pryce, what runs and what failed, each under its group", () => {
    show({
      command: command({
        needs: [needsCard()],
        working: [workingJob()],
        done: { succeeded: 0, failed: 1, latest: [doneJob()], window_hours: 24 },
      }),
    });
    expect(section("Needs you")?.textContent).toContain("Old date helper names: keep or rename?");
    expect(section("Running")?.textContent).toContain("Fix the voice lag on the Display");
    expect(section("Failed")?.textContent).toContain("Finance checks");
    expect(host.textContent).not.toContain("Nothing needs you");
  });

  it("says so in plain words when nothing waits or runs", () => {
    show({ command: command() });
    expect(host.textContent).toContain("Nothing needs you, and nothing is running.");
    expect(section("Needs you")).toBeNull();
  });

  it("shows loading, not the empty state, before the first answer", () => {
    show({});
    expect(host.textContent).toContain("Loading tasks…");
    expect(host.textContent).not.toContain("Nothing needs you");
  });

  it("answers the open conversation's approval through the chat's send", () => {
    useChatStore.setState({ messages: waitingOnApproval() });
    show({ command: command() });
    const card = section("Needs you")!.querySelector('[aria-label="Approval needed"]')!;
    expect(card.textContent).toContain("Send the email to Mom?");
    const yes = [...card.querySelectorAll("button")].find((b) => b.textContent === "Yes")!;
    act(() => yes.click());
    expect(send).toHaveBeenCalledWith("yes");
  });

  it("sends the answer to the conversation on screen", () => {
    useChatStore.setState({ sessionId: "s-open", messages: waitingOnApproval(), send: realSend });
    show({ command: command() });
    act(() => yes().click());
    expect(postMessageStream).toHaveBeenCalledWith(
      expect.objectContaining({ session_id: "s-open", message: "yes" }),
      expect.anything(),
      expect.anything()
    );
  });

  it("hides the approval while another conversation loads, since a send would go to the old one", () => {
    useChatStore.setState({ sessionId: "s-old", loadingSessionId: "s-next", messages: waitingOnApproval() });
    show({ command: command() });
    expect(approvalCard()).toBeNull();
    expect(host.textContent).not.toContain("In this conversation");
  });

  it("hides an approval left in a stretch that is no longer open, above the Earlier divider", () => {
    const rows = waitingOnApproval();
    useChatStore.setState({ sessionId: "s-closed", messages: rows, earlierCount: rows.length });
    show({ command: command() });
    expect(approvalCard()).toBeNull();
  });

  function onListView({ twoPanes }: { twoPanes: boolean }) {
    vi.spyOn(window, "matchMedia").mockImplementation(
      (query: string) =>
        ({ matches: twoPanes && query === TWO_PANES, media: query, addEventListener: () => undefined, removeEventListener: () => undefined }) as unknown as MediaQueryList
    );
    useNavStore.setState((s) => ({ view: { ...s.view, chat: "list" } }));
    useChatStore.setState({ messages: waitingOnApproval() });
    show({ command: command() });
  }

  it("hides the approval on the conversation list when the list fills the page", () => {
    onListView({ twoPanes: false });
    expect(approvalCard()).toBeNull();
  });

  it("shows the approval on the list view when two panes put the conversation beside it", () => {
    onListView({ twoPanes: true });
    expect(approvalCard()).not.toBeNull();
  });

  it("drops the approval once the conversation has answered it", () => {
    useChatStore.setState({ messages: [...waitingOnApproval(), { role: "user", content: "no" }] });
    show({ command: command() });
    expect(host.querySelector('[aria-label="Approval needed"]')).toBeNull();
    expect(host.textContent).toContain("Nothing needs you, and nothing is running.");
  });
});
