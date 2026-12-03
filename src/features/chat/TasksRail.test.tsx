// @vitest-environment happy-dom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { useChatStore } from "@/store/chatStore";

import { TasksPanel, type Tasks } from "./TasksRail";
import { command, doneJob, needsCard, waitingOnApproval, workingJob } from "./tasksFixtures";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let host: HTMLDivElement;
let root: Root;
const send = vi.fn(async () => undefined);

beforeEach(() => {
  send.mockClear();
  useChatStore.setState({ messages: [], isStreaming: false, send });
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
});

function show(tasks: Partial<Tasks>) {
  act(() => root.render(<TasksPanel tasks={{ command: null, error: false, reload: () => undefined, ...tasks }} />));
}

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
    expect(section("Failed recently")?.textContent).toContain("Finance checks");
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

  it("drops the approval once the conversation has answered it", () => {
    useChatStore.setState({ messages: [...waitingOnApproval(), { role: "user", content: "no" }] });
    show({ command: command() });
    expect(host.querySelector('[aria-label="Approval needed"]')).toBeNull();
    expect(host.textContent).toContain("Nothing needs you, and nothing is running.");
  });
});
