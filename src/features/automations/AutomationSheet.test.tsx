// @vitest-environment happy-dom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

import type { AutomationDetail } from "@/api/automations";

vi.mock("@/api/client", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/api/client")>()),
  apiFetch: vi.fn(),
}));
vi.mock("@/features/chat/openSession", () => ({ openSession: vi.fn() }));

import { apiFetch } from "@/api/client";
import { openSession } from "@/features/chat/openSession";
import { AutomationSheet } from "./AutomationSheet";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const saved = (id: string): AutomationDetail => ({
  id,
  name: `Saved ${id}`,
  description: "",
  enabled: true,
  trigger: { type: "cron", cron: "0 8 * * *", timezone: "America/New_York" },
  action: { type: "sazed_prompt", prompt: "Say hello" },
  outputs: { pushover: null, journal: null, skip_if_nothing: false },
  created_by: "console",
  next_run_at: null,
  last_run_at: null,
  upcoming: [],
  runs: [
    { id: "r1", triggered_by: "schedule", status: "success", started_at: "2026-12-24T13:00:00Z", finished_at: "2026-12-24T13:00:09Z", output: "Done", error: null, session_id: "s1", delivered: [] },
  ],
});

interface Held {
  path: string;
  method: string;
  answer: (value: unknown) => void;
}

let root: Root;
let held: Held[];
let holding: boolean;
const onClose = vi.fn();
const onKeep = vi.fn();

const settle = () => act(async () => void (await new Promise((r) => setTimeout(r, 0))));
const show = (target: string | null) =>
  act(async () => root.render(<AutomationSheet target={target} onClose={onClose} onKeep={onKeep} onChanged={() => {}} />));
const named = (name: string) =>
  [...document.querySelectorAll<HTMLElement>("button")].filter((b) => b.textContent?.trim() === name || b.getAttribute("aria-label") === name).pop();
const nameBox = () => document.querySelector<HTMLInputElement>('input[placeholder="Morning brief"]');

async function press(name: string) {
  const button = named(name);
  if (!button) throw new Error(`no "${name}" button in: ${document.body.textContent}`);
  await act(async () => button.click());
  await settle();
}

async function type(value: string) {
  const box = nameBox()!;
  await act(async () => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(box, value);
    box.dispatchEvent(new Event("input", { bubbles: true }));
  });
}

async function answer(match: (h: Held) => boolean, value: unknown) {
  const request = held.find(match);
  if (!request) throw new Error("that request was never made");
  held.splice(held.indexOf(request), 1);
  await act(async () => request.answer(value));
  await settle();
}

async function openEdited(id: string) {
  await show(id);
  await settle();
  await press("Settings");
  await type("Edited");
}

beforeEach(() => {
  held = [];
  holding = false;
  vi.mocked(apiFetch).mockImplementation((path: string, options?: RequestInit) => {
    if (path === "/automations/preview-schedule") return Promise.resolve({ upcoming: [] });
    if (!holding) return Promise.resolve(saved(path.split("/")[2]));
    return new Promise((resolve) => held.push({ path, method: options?.method ?? "GET", answer: resolve }));
  });
  const host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
});

afterEach(async () => {
  await act(async () => root.unmount());
  document.body.innerHTML = "";
  vi.clearAllMocks();
});

it("asks before opening a session over unsaved edits, and Discard goes there", async () => {
  await openEdited("a");
  await press("Runs");
  await press("Open session");
  expect(openSession).not.toHaveBeenCalled();
  await press("Discard");
  expect(openSession).toHaveBeenCalledWith("s1");
});

it("keeps the edits when switching to another automation is refused", async () => {
  await openEdited("a");
  await show("b");
  expect(document.body.textContent).toContain("Discard unsaved changes?");
  await press("Keep editing");
  expect(onKeep).toHaveBeenCalledWith("a");
  await show("a");
  expect(nameBox()!.value).toBe("Edited");
});

it("moves to the other automation once the edits are discarded", async () => {
  await openEdited("a");
  await show("b");
  await press("Discard");
  await press("Settings");
  expect(nameBox()!.value).toBe("Saved b");
});

it("drops the prompt when a save lands under it", async () => {
  await openEdited("a");
  holding = true;
  await press("Save");
  await press("Close");
  expect((named("Discard") as HTMLButtonElement).disabled).toBe(true);
  await answer((h) => h.method === "PATCH", {});
  expect(document.body.textContent).not.toContain("Discard unsaved changes?");
});

it("still lets edits go while a run is starting", async () => {
  await openEdited("a");
  holding = true;
  await press("Run now");
  await press("Close");
  await press("Discard");
  expect(onClose).toHaveBeenCalled();
});

it("ignores a load that belongs to an earlier visit", async () => {
  holding = true;
  await show("a");
  const [late] = held;
  await show(null);
  await show("a");
  await answer((h) => h !== late, saved("a"));
  await press("Settings");
  await type("Typed since");
  await answer((h) => h === late, saved("a"));
  expect(nameBox()!.value).toBe("Typed since");
});
