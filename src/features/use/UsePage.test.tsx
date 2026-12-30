// @vitest-environment happy-dom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/api/client", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/api/client")>()),
  apiFetch: vi.fn(),
}));

import { apiFetch } from "@/api/client";
import type { Use } from "@/api/use";
import { HUB_VIEWS } from "@/nav/hubViews";

import { UsePage } from "./UsePage";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const PAGES = HUB_VIEWS.reduce((n, hub) => n + hub.views.length, 0) + 1;

const on = (phone: number, pc: number, wall = 0) => ({ phone, pc, wall });

const WEEK: Use = {
  from: "2026-12-24",
  to: "2026-12-30",
  opens: {
    now: { "home:home": on(58, 14), "work:board": on(23, 18), "system:counts": on(0, 2), display: on(0, 0, 12) },
    before: { "home:home": on(41, 12), "work:board": on(19, 14), "work:plans": on(0, 5), display: on(0, 0, 9) },
  },
  notes: { now: { share: 14, key: 9, typed: 6, link: 3 }, before: { share: 8, key: 11, typed: 9, link: 3 } },
  buzzes: { now: { reached: 23, opened: 15, wrong: 2 }, before: { reached: 31, opened: 12, wrong: 6 } },
};

const NO_WEEK_BEFORE: Use = {
  ...WEEK,
  opens: { now: WEEK.opens.now, before: null },
  notes: { now: WEEK.notes!.now, before: null },
  buzzes: { now: WEEK.buzzes!.now, before: null },
};

const NOTHING: Use = {
  from: "2026-12-30",
  to: "2026-12-30",
  opens: { now: {}, before: null },
  notes: { now: { share: 0, key: 0, typed: 0, link: 0 }, before: null },
  buzzes: { now: { reached: 0, opened: 0, wrong: 0 }, before: null },
};

let host: HTMLDivElement;
let root: Root;

beforeEach(() => {
  vi.mocked(apiFetch).mockReset();
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
  vi.unstubAllEnvs();
  vi.useRealTimers();
});

function serve(...steps: (Use | Error)[]) {
  let at = 0;
  vi.mocked(apiFetch).mockImplementation(() => {
    const step = steps[Math.min(at++, steps.length - 1)];
    return step instanceof Error ? Promise.reject(step) : Promise.resolve(structuredClone(step));
  });
}

async function show(...steps: (Use | Error)[]) {
  serve(...steps);
  await act(async () => root.render(<UsePage />));
}

const text = () => host.textContent ?? "";

const sightedText = (el: Element) =>
  [...el.querySelectorAll("*")]
    .filter((e) => e.children.length === 0 && !e.closest(".sr-only"))
    .map((e) => (e.textContent ?? "").trim())
    .filter(Boolean);

function button(name: string, within: Element = host): HTMLButtonElement {
  const found = [...within.querySelectorAll("button")].filter((b) => b.textContent?.trim() === name);
  if (found.length !== 1) throw new Error(`expected one button "${name}", found ${found.length}`);
  return found[0];
}

const press = (name: string, within?: Element) =>
  act(async () => void button(name, within).dispatchEvent(new MouseEvent("click", { bubbles: true })));

const pick = (device: "All" | "Phone" | "PC" | "Wall") => press(device, host.querySelector('[aria-label="Device"]')!);

function section(label: string): Element {
  const found = host.querySelectorAll(`section[aria-label="${label}"]`);
  if (found.length !== 1) throw new Error(`expected one "${label}" section, found ${found.length}`);
  return found[0];
}

const items = (label: string) => [...section(label).querySelectorAll("li")].map(sightedText);

function pageRow(hub: string, page: string) {
  const found = items(hub).filter((r) => r[0] === page);
  if (found.length !== 1) throw new Error(`expected one "${page}" row in ${hub}, found ${found.length}`);
  return found[0];
}

function headline() {
  const title = [...host.querySelectorAll("p")].find((p) => /(pages|Display) (not )?opened|No pages counted/.test(p.textContent!));
  if (!title) throw new Error("no headline");
  return [title.textContent, title.nextElementSibling?.textContent];
}

const listed = () =>
  [...host.querySelectorAll("section")]
    .filter((s) => !["Notes still kept", "Buzzes"].includes(s.getAttribute("aria-label")!))
    .flatMap((s) => [...s.querySelectorAll("li")].map((li) => sightedText(li)[0]));

const header = () => sightedText(host.querySelector("header")!);
const status = () => host.querySelector('[role="status"]')?.textContent;

describe("a full week with a week before", () => {
  beforeEach(() => show(WEEK));

  it("asks Sazed for /use", () => {
    expect(vi.mocked(apiFetch).mock.calls.map((c) => c[0])).toEqual(["/use"]);
  });

  it("says how many pages were not opened, in both weeks, and how the opens moved", () => {
    expect(headline()).toEqual([
      `${PAGES - 4} of ${PAGES} pages not opened`,
      `${PAGES - 5} of them not the week before either. 127 opens, 27 more than the week before.`,
    ]);
  });

  it("gives each page its opens and the change", () => {
    expect(pageRow("Home", "Home")).toEqual(["Home", "+19", "72"]);
    expect(pageRow("Work", "Board")).toEqual(["Board", "+8", "41"]);
    expect(pageRow("Work", "Plans")).toEqual(["Plans", "−5", "0"]);
    expect(pageRow("System", "Counts")).toEqual(["Counts", "+2", "2"]);
    expect(pageRow("Wall", "Display")).toEqual(["Display", "+3", "12"]);
    expect(pageRow("Work", "Now")).toEqual(["Now", "0"]);
  });

  it("shows the notes by way, with their total and change", () => {
    expect(sightedText(section("Notes still kept").querySelector("h2")!)).toEqual(["32"]);
    expect(section("Notes still kept").querySelector("h2")!.textContent).toBe("Notes still kept32");
    expect(items("Notes still kept")).toEqual([
      ["14", "Share sheet", "+6"],
      ["9", "Save key", "−2"],
      ["6", "Typed", "−3"],
      ["3", "Pasted link", "same"],
    ]);
  });

  it("shows the buzzes", () => {
    expect(items("Buzzes")).toEqual([
      ["23", "Reached you", "−8"],
      ["15", "Opened", "+3"],
      ["2", "Still marked wrong", "−4"],
    ]);
  });

  it("names the week before in the key, and no column says there is none", () => {
    expect(text()).toContain("Week before");
    expect(text()).not.toContain("No week before");
    expect(text()).not.toContain("cover 7 days");
  });
});

describe("how the opens moved", () => {
  const moved = async (now: number, before: number) => {
    await show({
      ...WEEK,
      opens: { now: { "home:home": on(now, 0) }, before: { "home:home": on(before, 0) } },
    });
    return headline()[1];
  };

  it("says fewer", async () => {
    expect(await moved(3, 10)).toContain("3 opens, 7 fewer than the week before.");
  });

  it("says the same", async () => {
    expect(await moved(10, 10)).toContain("10 opens, the same as the week before.");
  });

  it("says one open, not one opens", async () => {
    expect(await moved(1, 1)).toContain("1 open, the same");
  });

  it("counts a week with no opens after one with some", async () => {
    await show({ ...WEEK, opens: { now: {}, before: { "home:home": on(4, 0) } } });
    expect(headline()).toEqual([
      `${PAGES} of ${PAGES} pages not opened`,
      `${PAGES - 1} of them not the week before either. 0 opens, 4 fewer than the week before.`,
    ]);
    expect(pageRow("Home", "Home")).toEqual(["Home", "−4", "0"]);
  });
});

describe("no week before", () => {
  beforeEach(() => show(NO_WEEK_BEFORE));

  it("says so and compares nothing", () => {
    expect(headline()).toEqual([`${PAGES - 4} of ${PAGES} pages not opened`, "127 opens. No week before yet."]);
    expect(pageRow("Home", "Home")).toEqual(["Home", "72"]);
    expect(items("Notes still kept")[0]).toEqual(["14", "Share sheet"]);
    expect(items("Buzzes")[0]).toEqual(["23", "Reached you"]);
    expect(sightedText(section("Notes still kept"))).toContain("No week before");
    expect(sightedText(section("Buzzes"))).toContain("No week before");
    expect(sightedText(host)).not.toContain("Week before");
  });
});

describe("nothing counted yet", () => {
  it("says only that", async () => {
    await show(NOTHING);
    expect(text()).toContain("What gets used");
    expect(text()).toContain("Nothing counted yet");
    expect(text()).not.toContain("not opened");
    expect(host.querySelectorAll("li")).toHaveLength(0);
    expect(header()).toEqual(["What gets used"]);
  });

  it("is not said while a count is missing", async () => {
    await show({ ...NOTHING, notes: null });
    expect(text()).not.toContain("Nothing counted yet");
    expect(text()).toContain("Couldn't load the notes count.");
  });
});

describe("no pages counted but notes there", () => {
  beforeEach(() => show({ ...NOTHING, notes: WEEK.notes, buzzes: WEEK.buzzes }));

  it("shows the notes and buzzes", () => {
    expect(headline()[0]).toBe("No pages counted yet");
    expect(text()).not.toContain("Nothing counted yet");
    expect(items("Notes still kept").map((i) => i[0])).toEqual(["14", "9", "6", "3"]);
    expect(items("Buzzes").map((i) => i[0])).toEqual(["23", "15", "2"]);
  });

  it("claims no page as unopened, and no dates", () => {
    expect(text()).not.toContain("not opened");
    expect(pageRow("Home", "Home")).toEqual(["Home"]);
    expect(pageRow("Wall", "Display")).toEqual(["Display"]);
    expect(header()).toEqual(["What gets used"]);
  });
});

describe.each([
  ["notes", "Notes still kept", "Couldn't load the notes count.", "Buzzes", "23"],
  ["buzzes", "Buzzes", "Couldn't load the buzz count.", "Notes still kept", "14"],
] as const)("%s is null", (key, label, message, other, first) => {
  const missing: Use = { ...WEEK, [key]: null };

  it("shows its message and Try again while the rest stays", async () => {
    await show(missing);
    expect(section(label).textContent).toContain(message);
    expect(button("Try again", section(label))).toBeTruthy();
    expect(items(label)).toEqual([]);
    expect(items(other)[0][0]).toBe(first);
    expect(section(other).textContent).not.toContain("Couldn't load");
    expect(pageRow("Home", "Home")).toEqual(["Home", "+19", "72"]);
    expect(headline()[0]).toBe(`${PAGES - 4} of ${PAGES} pages not opened`);
  });

  it("loads again on Try again", async () => {
    await show(missing, WEEK);
    await press("Try again", section(label));
    expect(apiFetch).toHaveBeenCalledTimes(2);
    expect(text()).not.toContain(message);
    expect(items(label).length).toBeGreaterThan(0);
  });
});

describe("the first load failing", () => {
  it("says so, with no numbers", async () => {
    await show(new Error("503"));
    expect(host.querySelector('[role="alert"]')?.textContent).toContain("Couldn't load the counts.");
    expect(host.querySelectorAll("li")).toHaveLength(0);
    expect(text()).not.toContain("Nothing counted yet");
    expect(text()).not.toContain("not opened");
  });

  it("works on Try again", async () => {
    await show(new Error("503"), new Error("503"), WEEK);
    await press("Try again");
    expect(text()).toContain("Couldn't load the counts.");
    await press("Try again");
    expect(text()).not.toContain("Couldn't load");
    expect(pageRow("Home", "Home")).toEqual(["Home", "+19", "72"]);
  });
});

describe("refreshing", () => {
  const at = (hour: number, minute: number) => vi.setSystemTime(new Date(2026, 11, 30, hour, minute));

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
    at(9, 15);
  });

  it("keeps the numbers when it fails, and says how old they are", async () => {
    await show(WEEK, new Error("503"), WEEK);
    expect(status()).toBe("Counted to 09:15");

    at(10, 40);
    await press("Refresh");
    expect(status()).toBe("Couldn't refresh. Counted to 09:15.");
    expect(pageRow("Home", "Home")).toEqual(["Home", "+19", "72"]);
    expect(headline()[0]).toBe(`${PAGES - 4} of ${PAGES} pages not opened`);
    expect(items("Notes still kept")[0][0]).toBe("14");
    expect(text()).not.toContain("Couldn't load");

    at(10, 41);
    await press("Try again");
    expect(status()).toBe("Counted to 10:41");
  });

  it("shows the new numbers when it works", async () => {
    await show(WEEK, { ...WEEK, opens: { ...WEEK.opens, now: { "home:home": on(90, 14) } } });
    await press("Refresh");
    expect(pageRow("Home", "Home")).toEqual(["Home", "+51", "104"]);
  });
});

describe("the device filter", () => {
  const CONSOLE = PAGES - 1;
  beforeEach(() => show(WEEK));

  it("lists every page under All, the Display among them", () => {
    expect(listed()).toHaveLength(PAGES);
    expect(listed()).toContain("Display");
    expect(headline()[0]).toContain(`of ${PAGES} pages`);
  });

  it("leaves the Display out for the phone, and changes the numbers and the headline", async () => {
    await pick("Phone");
    expect(listed()).toHaveLength(CONSOLE);
    expect(listed()).not.toContain("Display");
    expect(headline()).toEqual([
      `${CONSOLE - 2} of ${CONSOLE} pages not opened on the phone`,
      `${CONSOLE - 2} of them not the week before either. 81 opens, 21 more than the week before.`,
    ]);
    expect(pageRow("Home", "Home")).toEqual(["Home", "+17", "58"]);
    expect(pageRow("System", "Counts")).toEqual(["Counts", "0"]);
  });

  it("leaves the Display out for the PC too", async () => {
    await pick("PC");
    expect(listed()).toHaveLength(CONSOLE);
    expect(listed()).not.toContain("Display");
    expect(headline()).toEqual([
      `${CONSOLE - 3} of ${CONSOLE} pages not opened on the PC`,
      `${CONSOLE - 4} of them not the week before either. 34 opens, 3 more than the week before.`,
    ]);
    expect(pageRow("Home", "Home")).toEqual(["Home", "+2", "14"]);
    expect(pageRow("Work", "Plans")).toEqual(["Plans", "−5", "0"]);
  });

  it("lists only the Display for the wall, and counts no console page against it", async () => {
    await pick("Wall");
    expect(listed()).toEqual(["Display"]);
    expect(pageRow("Wall", "Display")).toEqual(["Display", "+3", "12"]);
    const [title, detail] = headline();
    expect(title).toBe("Display opened on the wall");
    expect(detail).toContain("12 opens, 3 more than the week before.");
    expect(detail).not.toContain("of them");
  });

  it("goes back to every device, without asking Sazed again or touching the notes", async () => {
    await pick("Phone");
    expect(items("Notes still kept")[0]).toEqual(["14", "Share sheet", "+6"]);
    await pick("All");
    expect(listed()).toHaveLength(PAGES);
    expect(headline()[0]).toBe(`${PAGES - 4} of ${PAGES} pages not opened`);
    expect(pageRow("Home", "Home")).toEqual(["Home", "+19", "72"]);
    expect(apiFetch).toHaveBeenCalledTimes(1);
  });
});

describe.each(["All", "Phone", "PC"] as const)("a page the console does not list, under %s", (device) => {
  it("changes neither the total nor the bars", async () => {
    const unlisted = { "work:gone": on(900, 700), "old:page": on(500, 400, 300) };
    await show(WEEK, {
      ...WEEK,
      opens: { now: { ...WEEK.opens.now, ...unlisted }, before: { ...WEEK.opens.before!, "work:gone": on(50, 40) } },
    });
    await pick(device);
    const drawn = () => ({
      headline: headline(),
      boxes: [...host.querySelectorAll("section")].map((s) => s.outerHTML),
    });
    const without = drawn();
    await press("Refresh");
    expect(apiFetch).toHaveBeenCalledTimes(2);
    expect(drawn()).toEqual(without);
  });
});

describe("an empty week after counting began", () => {
  const empty: Use = { ...NOTHING, from: "2026-12-28", notes: WEEK.notes, buzzes: WEEK.buzzes };

  it.each([
    ["with notes and buzzes", empty],
    ["with none either", { ...NOTHING, from: "2026-12-28" }],
  ])("shows 0 opens, %s", async (_name, use) => {
    await show(use);
    expect(text()).not.toContain("No pages counted yet");
    expect(text()).not.toContain("Nothing counted yet");
    expect(headline()[0]).toBe(`${PAGES} of ${PAGES} pages not opened`);
    expect(headline()[1]).toContain("0 opens. No week before yet.");
    expect(pageRow("Home", "Home")).toEqual(["Home", "0"]);
    await pick("Wall");
    expect(headline()[0]).toBe("Display not opened on the wall");
    expect(header()).toEqual(["What gets used", "28 Dec to 30 Dec"]);
  });
});

describe("the rule of a count", () => {
  it("is on the page", async () => {
    await show(WEEK);
    expect(text()).toContain("A page counts after 3 seconds on screen. The wall counts when you touch or talk to it");
  });
});

describe.each([
  ["notes", "Notes still kept", "buzzes", "Buzzes"],
  ["buzzes", "Buzzes", "notes", "Notes still kept"],
] as const)("a refresh whose %s is null", (key, label, _otherKey, other) => {
  const opens = { ...WEEK.opens, now: { "home:home": on(90, 14) } };
  const missing: Use = { ...WEEK, opens, [key]: null };
  const later: Use = {
    ...WEEK,
    opens,
    notes: { now: { share: 41, key: 42, typed: 43, link: 44 }, before: null },
    buzzes: { now: { reached: 61, opened: 62, wrong: 63 }, before: null },
  };
  const said = () => `${section(label).textContent} ${status()}`;
  const again = () => {
    const found = [...host.querySelectorAll("button")].filter((b) => /^(Refresh|Try again)$/.test(b.textContent!.trim()));
    return act(async () => void found[found.length - 1].dispatchEvent(new MouseEvent("click", { bubbles: true })));
  };

  it("keeps the earlier numbers and says that part couldn't refresh", async () => {
    await show(WEEK, missing);
    const earlier = items(label);
    await press("Refresh");
    expect(items(label)).toEqual(earlier);
    expect(said()).toMatch(/couldn't refresh/i);
    expect(section(other).textContent).not.toMatch(/couldn't/i);
    expect(pageRow("Home", "Home")).toEqual(["Home", "+51", "104"]);
  });

  it("still keeps them on the next one, and takes new ones when they come", async () => {
    await show(WEEK, missing, missing, later);
    const earlier = items(label);
    await press("Refresh");
    await again();
    expect(apiFetch).toHaveBeenCalledTimes(3);
    expect(items(label)).toEqual(earlier);
    await again();
    expect(items(label)[0][0]).toBe(String(Object.values(later[key]!.now)[0]));
    expect(said()).not.toMatch(/couldn't/i);
  });
});

describe("while refreshing", () => {
  it("the button says so and keeps focus", async () => {
    await show(WEEK);
    let finish!: (use: Use) => void;
    vi.mocked(apiFetch).mockImplementationOnce(() => new Promise((done) => (finish = done)));
    const refresh = button("Refresh");
    refresh.focus();
    await press("Refresh");

    expect(refresh.isConnected).toBe(true);
    expect(refresh.textContent).toMatch(/refreshing|trying/i);
    expect(refresh.disabled).toBe(false);
    expect(document.activeElement).toBe(refresh);

    await act(async () => finish(structuredClone(WEEK)));
    expect(refresh.textContent?.trim()).toBe("Refresh");
    expect(document.activeElement).toBe(refresh);
  });
});

describe("every page of the console", () => {
  const keys = HUB_VIEWS.flatMap((hub) => hub.views.map((view) => `${hub.id}:${view.id}`));
  const each: Use = {
    ...WEEK,
    opens: { now: Object.fromEntries([...keys, "display"].map((k, i) => [k, on(i + 1, 0)])), before: null },
  };

  it("is on the page once, under its hub, with its own count", async () => {
    await show(each);
    const want = (label: string, views: string[], from: number) =>
      expect(items(label).sort(), label).toEqual(views.map((v, i) => [v, String(from + i)]).sort());

    let from = 1;
    for (const hub of HUB_VIEWS) {
      want(hub.label, hub.views.map((v) => v.label), from);
      from += hub.views.length;
    }
    want("Wall", ["Display"], from);

    const listed = [...host.querySelectorAll("section")].map((s) => s.getAttribute("aria-label"));
    expect(listed.sort()).toEqual([...HUB_VIEWS.map((h) => h.label), "Wall", "Notes still kept", "Buzzes"].sort());
  });

  it("says when all were opened", async () => {
    await show(each);
    expect(headline()[0]).toBe(`All ${PAGES} pages opened`);
  });
});

describe.each([
  ["Pacific/Pago_Pago", 660],
  ["America/New_York", 300],
  ["UTC", 0],
  ["Asia/Kolkata", -330],
  ["Pacific/Kiritimati", -840],
])(
  "the dates in %s",
  (zone, offset) => {
    beforeEach(() => {
      vi.stubEnv("TZ", zone);
    });

    it("are the days Sazed sent", async () => {
      expect(new Date(2026, 11, 30).getTimezoneOffset()).toBe(offset);
      await show(WEEK);
      expect(header()).toEqual(["What gets used", "24 Dec to 30 Dec"]);
    });

    it("are one day when the week is one day old", async () => {
      await show({ ...NO_WEEK_BEFORE, from: "2026-12-30" });
      expect(header()).toEqual(["What gets used", "30 Dec"]);
    });

    it("say notes and buzzes cover 7 days when the count is younger", async () => {
      await show({ ...NO_WEEK_BEFORE, from: "2026-12-28" });
      expect(header()).toEqual(["What gets used", "28 Dec to 30 Dec"]);
      expect(headline()[1]).toBe("127 opens. No week before yet. Notes and buzzes cover 7 days.");
    });
  },
);
