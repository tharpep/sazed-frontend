// @vitest-environment happy-dom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { Message } from "@/mock/data";
import { useChatStore } from "@/store/chatStore";

import { MessageList } from "./MessageList";
import { waitingOnApproval } from "./tasksFixtures";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let host: HTMLDivElement;
let root: Root;
const send = vi.fn(async () => undefined);

beforeEach(() => {
  send.mockClear();
  Element.prototype.scrollIntoView = () => undefined;
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
});

function show(messages: Message[]) {
  useChatStore.setState({ messages, isStreaming: false, send });
  act(() => root.render(<MessageList />));
}

const yesButtons = () =>
  [...host.querySelectorAll('[aria-label="Approval needed"]')].map(
    (card) => [...card.querySelectorAll("button")].find((b) => b.textContent === "Yes")!
  );

describe("MessageList approvals", () => {
  it("keeps only the approval the conversation ends on live; an older one is inert", () => {
    show([...waitingOnApproval(), { role: "user", content: "yes" }, ...waitingOnApproval()]);
    const [older, latest] = yesButtons();
    expect(older.disabled).toBe(true);
    expect(latest.disabled).toBe(false);
    act(() => older.click());
    expect(send).not.toHaveBeenCalled();
  });

  it("leaves an approval inert once it has been answered, from the rail or anywhere", () => {
    show([...waitingOnApproval(), { role: "user", content: "yes" }, { role: "assistant", content: "Sent." }]);
    const [answered] = yesButtons();
    expect(answered.disabled).toBe(true);
    act(() => answered.click());
    expect(send).not.toHaveBeenCalled();
  });
});
