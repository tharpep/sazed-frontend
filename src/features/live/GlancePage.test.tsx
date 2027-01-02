// @vitest-environment happy-dom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/api/live", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/api/live")>()),
  getLive: vi.fn(),
}));

import { getLive } from "@/api/live";
import { TooltipProvider } from "@/components/ui/tooltip";
import { parseDeepLink } from "@/nav/deepLinks";
import { useNavStore } from "@/store/navStore";

import { GlancePage } from "./GlancePage";
import { done, need, openUnit, payload, planMap, project } from "./liveFixtures";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let host: HTMLDivElement;
let root: Root;
let opened: [string, string | undefined][];

beforeEach(() => {
  vi.useFakeTimers();
  vi.mocked(getLive).mockResolvedValue(
    payload({
      projects: [project({ slug: "board", title: "The board" })],
      maps: [planMap({ slug: "p31-design-maps", title: "Design maps" })],
    }),
  );
  opened = [];
  vi.spyOn(window, "open").mockImplementation((url?: string | URL, target?: string) => {
    opened.push([String(url), target]);
    return null;
  });
  useNavStore.setState({ hub: "home", open: {}, read: {}, sheet: {} });
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
  vi.restoreAllMocks();
  vi.useRealTimers();
});

async function mountGlance() {
  await act(async () => {
    root.render(
      <TooltipProvider>
        <GlancePage />
      </TooltipProvider>,
    );
    await vi.advanceTimersByTimeAsync(0);
  });
}

function tapOn(title: string) {
  const label = [...host.querySelectorAll<HTMLElement>("*")].find(
    (el) => el.textContent?.trim() === title && el.children.length === 0,
  );
  const target = label?.closest('button, a, [role="button"], [role="link"]');
  if (!target) throw new Error(`no tappable element holds ${title}`);
  act(() => void target.dispatchEvent(new MouseEvent("click", { bubbles: true })));
}

function linkOf([url]: [string, string | undefined]) {
  return parseDeepLink(new URL(url, "http://console.test").search);
}

describe("GlancePage taps", () => {
  it("opens a project in the console in a new tab, and leaves glance where it is", async () => {
    await mountGlance();
    tapOn("The board");
    expect(opened).toHaveLength(1);
    expect(opened[0][1]).toBe("_blank");
    expect(linkOf(opened[0])).toEqual({ hub: "work", view: "projects", items: [{ kind: "project", id: "board" }] });
    expect(useNavStore.getState().hub).toBe("home");
  });

  it.each([
    ["item:c-7", "?page=backlog&item=c-7"],
    ["job:j-5", "?open=job%3Aj-5"],
  ])("opens the card %s in the console in a new tab", async (card_id, search) => {
    vi.mocked(getLive).mockResolvedValue(payload({ needs_you: [need({ kind: "card", title: "Approve the job", ref: { card_id } })] }));
    await mountGlance();
    tapOn("Approve the job");
    expect(new URL(opened[0][0], "http://console.test").search).toBe(search);
  });

  it("opens a running job in the console in a new tab", async () => {
    vi.mocked(getLive).mockResolvedValue(payload({ open: [openUnit({ kind: "job", id: "j-5", title: "Compare note tools", computer: null })] }));
    await mountGlance();
    tapOn("Compare note tools");
    expect(opened).toHaveLength(1);
    expect(new URL(opened[0][0], "http://console.test").search).toBe("?open=job%3Aj-5");
  });

  it("opens a finished row's card in the console in a new tab", async () => {
    const result = { changed: "The list sorts by date.", checks: [], before: null, after: null, at: "2030-06-01T00:00:00Z" };
    vi.mocked(getLive).mockResolvedValue(payload({ recent: [done({ title: "Sort the jars", card: "c-7", result })] }));
    await mountGlance();
    tapOn("Sort the jars");
    expect(opened).toHaveLength(1);
    expect(new URL(opened[0][0], "http://console.test").search).toBe("?page=backlog&item=c-7");
  });

  it("opens a map's plan in the console in a new tab", async () => {
    await mountGlance();
    tapOn("Design maps");
    expect(opened).toHaveLength(1);
    expect(opened[0][1]).toBe("_blank");
    expect(linkOf(opened[0])).toEqual({ hub: "work", view: "plans", items: [{ kind: "plan", id: "p31-design-maps" }] });
  });
});
