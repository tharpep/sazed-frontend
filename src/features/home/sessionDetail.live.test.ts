// @vitest-environment happy-dom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

import type { News } from "@/lib/liveStream";

const getSession = vi.fn();
vi.mock("@/api/sessions", () => ({ getSession: (id: string) => getSession(id) }));

const stream = vi.hoisted(() => ({ connected: true, ears: new Set<(news: unknown) => void>() }));
vi.mock("@/lib/liveStream", () => ({
  isConnected: () => stream.connected,
  listen: (hear: (news: unknown) => void) => {
    stream.ears.add(hear);
    return () => stream.ears.delete(hear);
  },
}));

import { useSessionDetail } from "./sessionDetail";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let root: Root;
let id = "";
let tests = 0;

function Reader() {
  useSessionDetail(id);
  return null;
}

const wait = (ms = 0) => act(async () => void (await vi.advanceTimersByTimeAsync(ms)));
const tell = (news: News) => act(async () => void [...stream.ears].forEach((hear) => hear(news)));
const changed = () => tell({ kind: "sessions", ids: [id] });

beforeEach(async () => {
  vi.useFakeTimers();
  stream.connected = true;
  id = `s${++tests}`;
  getSession.mockReset();
  getSession.mockImplementation(async () => ({ last_heard_at: "a", agents: [] }));
  root = createRoot(document.createElement("div"));
  await act(async () => root.render([createElement(Reader, { key: 1 }), createElement(Reader, { key: 2 })]));
  await wait();
});

afterEach(async () => {
  await act(async () => root.unmount());
  vi.useRealTimers();
});

it("asks once for two readers, and once more for one change", async () => {
  expect(getSession).toHaveBeenCalledTimes(1);
  await wait(2000);
  await changed();
  expect(getSession).toHaveBeenCalledTimes(2);
  await wait(5000);
  expect(getSession).toHaveBeenCalledTimes(2);
});

it("passes over another session's change", async () => {
  await wait(2000);
  await tell({ kind: "sessions", ids: ["someone-else"] });
  await wait(5000);
  expect(getSession).toHaveBeenCalledTimes(1);
});

it("asks again as soon as the stream is back, however recent the last answer", async () => {
  await wait(3000);
  await tell({ kind: "ready" });
  expect(getSession).toHaveBeenCalledTimes(2);
});

it("asks again when the page shows, however recent the last answer", async () => {
  await wait(3000);
  await act(async () => void document.dispatchEvent(new Event("visibilitychange")));
  expect(getSession).toHaveBeenCalledTimes(2);
});

it("asks about once a second through steady changes and slow answers, and then stops", async () => {
  getSession.mockImplementation(() => new Promise((done) => setTimeout(() => done({ last_heard_at: "b", agents: [] }), 300)));
  await wait(2000);
  for (let i = 0; i < 50; i++) {
    await changed();
    await wait(100);
  }
  const asked = getSession.mock.calls.length - 1;
  expect(asked).toBeGreaterThanOrEqual(3);
  expect(asked).toBeLessThanOrEqual(8);
  await wait(3000);
  const settled = getSession.mock.calls.length;
  await wait(10_000);
  expect(getSession).toHaveBeenCalledTimes(settled);
});
