// @vitest-environment happy-dom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/api/plans", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/api/plans")>()),
  getPlan: vi.fn(),
  listPlanVersions: vi.fn(),
}));

import { getPlan, listPlanVersions, type Plan, type ResolvedMap } from "@/api/plans";
import { serveMap } from "@/dev/mocks/planMap/model";
import { PHONE_QUERY } from "@/hooks/useIsMobile";

import served from "./map/served-map.json";
import { PlanView } from "./PlanView";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const LANES = [
  { id: "build", name: "Build" },
  { id: "later", name: "Later" },
  { id: "bare", name: "Bare" },
];

const MAP = serveMap(
  LANES,
  [
    { id: "store", lane: "build", title: "Store it", links: ["section:s1"], cards: [{ id: "item:aaaa1111", title: "Write the table", stage: "done" }] },
    { id: "draw", lane: "build", title: "Draw it", links: ["section:s2"], cards: [{ id: "item:bbbb2222", title: "Pick the colours", stage: "needs_me" }] },
    { id: "share", lane: "later", title: "Share it", links: ["section:gone"], broken: ["section:gone"] },
  ],
  [
    { from: "store", to: "draw", label: "feeds" },
    { from: "draw", to: "share" },
    { from: "draw", to: "nowhere" },
  ]
);

const section = (id: string, title: string) => ({ id, title, level: 2, text: `About ${title}`, cards: [] });

function plan(map: ResolvedMap | null): Plan {
  return {
    id: "p",
    slug: "p99",
    title: "Plan 99",
    state: "active",
    version: 2,
    shown_version: 2,
    body: "",
    preamble: "Words first",
    sections: [section("s1", "Storage"), section("s2", "Drawing")],
    unlinked_cards: [],
    map,
  } as unknown as Plan;
}

let host: HTMLDivElement;
let root: Root;
const realMatchMedia = window.matchMedia;

type Width = "phone" | "overlay" | "inline";

async function show(map: ResolvedMap | null, width: Width = "overlay") {
  vi.mocked(getPlan).mockResolvedValue(plan(map));
  vi.mocked(listPlanVersions).mockResolvedValue([]);
  const value = (query: string) =>
    ({ matches: width === (query === PHONE_QUERY ? "phone" : "inline"), media: query, addEventListener: () => undefined, removeEventListener: () => undefined }) as unknown as MediaQueryList;
  Object.defineProperty(window, "matchMedia", { configurable: true, writable: true, value });
  await act(async () => root.render(
      <main>
        <PlanView slug="p99" version={null} onBack={() => undefined} onView={() => undefined} onCompare={() => undefined} />
      </main>
    ));
}

const panel = () => document.querySelector<HTMLElement>('[data-slot="detail-panel"]');
const mapSection = () => document.querySelector<HTMLElement>('section[aria-label="Map"]');

async function press(el: Element | null | undefined) {
  if (!el) throw new Error("nothing to press");
  await act(async () => {
    (el as HTMLElement).click();
    await new Promise((r) => setTimeout(r, 0));
  });
}

const stop = (title: string) => document.querySelector(`section[aria-label="Map"] ol button[aria-label^="${title}"]`);
const inPanel = (title: string) => [...panel()!.querySelectorAll("button")].find((b) => b.textContent?.includes(title));
const heading = () => panel()?.querySelector("h2")?.textContent;

function group(title: string): string {
  const label = [...panel()!.querySelectorAll("*")].find((el) => !el.children.length && el.textContent === title);
  return label?.closest("section")?.textContent ?? "";
}

beforeEach(() => {
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
  Object.defineProperty(window, "matchMedia", { configurable: true, writable: true, value: realMatchMedia });
  vi.restoreAllMocks();
});

describe.each<[string, Width, string]>([
  ["wide desktop", "inline", "inline"],
  ["narrow desktop", "overlay", "overlay"],
  ["phone", "phone", "sheet"],
])("a plan's map on a %s", (_name, width, mode) => {
  it("draws every lane above the plan's text", async () => {
    await show(MAP, width);
    for (const lane of LANES) expect(mapSection()!.textContent).toContain(lane.name);
    const words = [...document.querySelectorAll("p")].find((p) => p.textContent === "Words first")!;
    expect(mapSection()!.compareDocumentPosition(words) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it("opens a stop with its cards and names what it leads to and what feeds it", async () => {
    await show(MAP, width);
    await press(stop("Draw it"));
    expect(heading()).toBe("Draw it");
    expect(panel()!.dataset.mode).toBe(mode);
    expect(panel()!.textContent).toContain("Pick the colours");
    expect(group("Leads to")).toContain("Share it");
    expect(group("Leads to")).not.toContain("Store it");
    expect(group("Fed by")).toContain("Store it");
    expect(group("Fed by")).not.toContain("Share it");
  });

  it("follows a link to the next stop and starts it at the top", async () => {
    await show(MAP, width);
    await press(stop("Draw it"));
    const before = panel()!.querySelector(".overflow-y-auto")!;
    await press(inPanel("Share it"));
    expect(heading()).toBe("Share it");
    expect(panel()!.querySelector(".overflow-y-auto")).not.toBe(before);
  });

  it("steps through every stop in lane order and says which one it is on", async () => {
    await show(MAP, width);
    await press(stop("Draw it"));
    const step = (name: string) => panel()!.querySelector<HTMLButtonElement>(`button[aria-label="${name}"]`)!;
    await press(step("Previous stop"));
    expect(heading()).toBe("Store it");
    expect(step("Previous stop").disabled).toBe(true);
    await press(step("Next stop"));
    expect(heading()).toBe("Draw it");
    await press(step("Next stop"));
    expect(heading()).toBe("Share it");
    expect(step("Next stop").disabled).toBe(true);
    expect(panel()!.querySelector("[aria-live]")!.textContent).toBe("Stop 3 of 3: Share it");
  });

  it("goes to a plan section: the panel closes, the page scrolls there and focus follows", async () => {
    await show(MAP, width);
    const target = document.getElementById("section-s2")!;
    const scroll = vi.fn(() => expect(panel()).toBeNull());
    target.scrollIntoView = scroll;
    await press(stop("Draw it"));
    await press(inPanel("Go to this section"));
    await vi.waitFor(() => expect(document.activeElement).toBe(target));
    expect(scroll).toHaveBeenCalledTimes(1);
  });
});

describe("a plan's map", () => {
  it("names a link that points at nothing, and says when a lane is empty", async () => {
    await show(MAP);
    expect(mapSection()!.textContent).toContain("1 link points at nothing.");
    expect(mapSection()!.textContent).toContain("section:gone");
    expect(mapSection()!.textContent).toContain("This lane has no stops yet.");
  });

  it("draws the map a real plan was served", async () => {
    await show(served.map as ResolvedMap);
    expect(mapSection()!.querySelectorAll("ol button")).toHaveLength(served.map.stops.length);
  });

  it("is absent from a plan with none", async () => {
    await show(null);
    expect(mapSection()).toBeNull();
    expect(document.body.textContent).toContain("Words first");
  });
});
