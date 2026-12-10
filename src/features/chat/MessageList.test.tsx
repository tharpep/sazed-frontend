// @vitest-environment happy-dom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MotionGlobalConfig } from "motion/react";

import type { Message } from "@/mock/data";
import { useChatStore } from "@/store/chatStore";

import { MessageList } from "./MessageList";
import { waitingOnApproval } from "./tasksFixtures";

MotionGlobalConfig.skipAnimations = true;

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

function show(messages: Message[], earlierCount = 0) {
  useChatStore.setState({ messages, earlierCount, isStreaming: false, send });
  act(() => root.render(<MessageList />));
}

const exchange = (q: string): Message[] => [
  { role: "user", content: q },
  { role: "assistant", content: `re: ${q}` },
];

const dividers = () => host.querySelectorAll('[data-slot="earlier-divider"]');
const editButtons = () => host.querySelectorAll('[aria-label="Edit message"]');

describe("MessageList's Earlier divider", () => {
  it("draws no divider while the whole conversation is the open stretch", () => {
    show([...exchange("one"), ...exchange("two")]);
    expect(dividers()).toHaveLength(0);
    expect(editButtons()).toHaveLength(2);
  });

  it("puts the divider between the earlier stretch and the new messages, editable only below it", () => {
    show([...exchange("old"), ...exchange("new")], 2);
    const [divider] = dividers();
    expect(divider.textContent).toBe("Earlier");
    const before = [...host.querySelectorAll("[data-earlier]")];
    expect(before).toHaveLength(2);
    expect(before.every((el) => el.compareDocumentPosition(divider) & Node.DOCUMENT_POSITION_FOLLOWING)).toBe(true);
    expect(editButtons()).toHaveLength(1);
    expect(divider.compareDocumentPosition(editButtons()[0]) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it("draws the divider under a stretch that is no longer open before anything new is said", () => {
    show(exchange("old"), 2);
    const [divider] = dividers();
    const earlier = [...host.querySelectorAll("[data-earlier]")];
    expect(earlier[earlier.length - 1].compareDocumentPosition(divider) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(editButtons()).toHaveLength(0);
  });

  it("keeps an approval above the divider inert", () => {
    show(waitingOnApproval(), waitingOnApproval().length);
    expect(yesButtons()[0].disabled).toBe(true);
  });
});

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
