// @vitest-environment happy-dom
import { act, type ReactNode } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { apiFetch, gatewayFetch } from "@/api/client";

import { BackPanel } from "./BackPanel";
import { BackRow } from "./BackRow";
import { ReturnsPage } from "./ReturnsPage";
import { useReturns, type ReturnsState } from "./useReturns";

vi.mock("@/api/client", async (original) => ({
  ...(await original<typeof import("@/api/client")>()),
  apiFetch: vi.fn(),
  gatewayFetch: vi.fn(),
}));

const TODAY = "2026-12-29";
const LOST = new TypeError("Failed to fetch");
const routine = (id: string, title: string, over = {}) => ({
  id,
  title,
  rhythm: { from: "done", every: 2, unit: "weeks" },
  last_done: "2026-12-14",
  next: "2026-12-28",
  gaps: [],
  ticked_today: false,
  rev: 1,
  ...over,
});
const SHEETS = routine("a", "Sheets");
const FILTER = routine("b", "Filter");
const ticked = (r: typeof SHEETS) => ({ ...r, rev: r.rev + 1, next: "2027-01-12", last_done: TODAY, ticked_today: true });

let root: Root;
let state: ReturnsState;

function Shown({ children }: { children: (state: ReturnsState) => ReactNode }) {
  state = useReturns();
  return children(state);
}

const wait = (ms: number) => act(async () => void (await vi.advanceTimersByTimeAsync(ms)));
const words = () => document.body.textContent ?? "";
const button = (name: string) =>
  [...document.querySelectorAll("button")].find((b) => (b.getAttribute("aria-label") ?? b.textContent) === name) as HTMLButtonElement;
const press = async (name: string) => {
  act(() => button(name).click());
  await wait(600);
};
const routines = (...list: object[]) => vi.mocked(apiFetch).mockResolvedValue({ routines: list });
const reload = () => act(async () => void (await state.load()));

async function show(node: ReactNode) {
  act(() => root.render(node));
  await wait(600);
}
const panel = () => (
  <Shown>{(s) => <BackPanel state={s} today={TODAY} open onClose={() => {}} onOpenNote={() => {}} onAll={() => {}} />}</Shown>
);
const row = () => <Shown>{(s) => <BackRow state={s} today={TODAY} onOpen={() => {}} />}</Shown>;

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  vi.useFakeTimers({ now: new Date(2026, 11, 29, 9, 0) });
  routines(SHEETS);
  vi.mocked(gatewayFetch).mockReset().mockResolvedValue({ notes: [], total: 0 });
  const host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
});

afterEach(() => {
  act(() => root.unmount());
  document.body.replaceChildren();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("the Back today panel", () => {
  it("offers Undo only for what this screen did", async () => {
    routines(SHEETS, FILTER);
    await show(panel());
    routines(ticked(SHEETS), FILTER);
    await reload();
    expect(words()).toContain("No longer waiting");
    expect(button("Undo: Sheets")).toBeUndefined();

    routines(ticked(SHEETS), ticked(FILTER));
    await press("Done: Filter");
    expect(button("Undo: Filter")).toBeDefined();
    expect(words()).toContain("Nothing is left");
  });

  it("names the half that failed and never says nothing is left", async () => {
    vi.mocked(gatewayFetch).mockRejectedValue(LOST);
    routines(ticked(SHEETS));
    await show(panel());
    expect(words()).toContain("Couldn't load the notes.");
    expect(words()).not.toContain("Nothing is left");
  });

  it("lists what falls due while it is open", async () => {
    await show(panel());
    routines(SHEETS, FILTER);
    await reload();
    expect(button("Done: Filter")).toBeDefined();
  });
});

describe("the row on Home", () => {
  it("holds Done for a moment when another item takes the place of the last", async () => {
    routines();
    await show(row());
    routines(SHEETS, FILTER);
    await reload();
    const [first, next] = button("Done: Sheets") ? [SHEETS, FILTER] : [FILTER, SHEETS];
    expect(button(`Done: ${first.title}`).disabled).toBe(false);
    routines(ticked(first), next);
    await press(`Done: ${first.title}`);
    expect(button(`Done: ${next.title}`).disabled).toBe(true);
    await wait(1200);
    expect(button(`Done: ${next.title}`).disabled).toBe(false);
  });
});

describe("the Coming back page", () => {
  it("keeps an open form on its routine when another screen stops it", async () => {
    await show(<ReturnsPage />);
    act(() => [...document.querySelectorAll("button")].find((b) => b.textContent?.startsWith("Sheets"))!.click());
    await wait(100);
    routines();
    await wait(60_000);
    expect(words()).toContain("This routine was stopped on another screen.");
    expect(button("Save").disabled).toBe(true);
    expect(button("Add routine")).toBeUndefined();
  });

  it("drops a later Last done that the form no longer shows", async () => {
    await show(<ReturnsPage />);
    act(() => [...document.querySelectorAll("button")].find((b) => b.textContent?.startsWith("Sheets"))!.click());
    await wait(100);
    const last = document.querySelector<HTMLInputElement>("#routine-last")!;
    act(() => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(last, "2026-12-30");
      last.dispatchEvent(new Event("input", { bubbles: true }));
    });
    expect(words()).toContain("Use today or an earlier day.");
    act(() => [...document.querySelectorAll<HTMLElement>("button, [role=radio]")].find((b) => b.textContent === "Same weekday")!.click());
    await press("Save");
    const put = vi.mocked(apiFetch).mock.calls.find(([, o]) => o?.method === "PUT");
    expect(JSON.parse(String(put?.[1]?.body))).toMatchObject({ last_done: "2026-12-14", rhythm: { from: "weekday" } });
  });

  it("names the notes that failed instead of calling them empty", async () => {
    vi.mocked(gatewayFetch).mockRejectedValue(LOST);
    await show(<ReturnsPage />);
    expect(words()).toContain("Couldn't load the notes.");
    expect(words()).not.toContain("No notes on their way back");
  });
});
