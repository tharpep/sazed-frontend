import { describe, expect, it } from "vitest";

import { HUB_VIEWS, type HubId } from "@/nav/hubViews";
import { MORE_HUBS, PHONE_BAR, isHere, isNotes, litSlot, moreHub } from "./hubMeta";

const viewsOf = (hub: HubId) => HUB_VIEWS.find((h) => h.id === hub)!.views.map((v) => v.id);

describe("PHONE_BAR", () => {
  it("is Home, Chat, Board, Notes in that order", () => {
    expect(PHONE_BAR.map((s) => s.id)).toEqual(["home", "chat", "board", "notes"]);
    expect(PHONE_BAR.map((s) => s.label)).toEqual(["Home", "Chat", "Board", "Notes"]);
  });

  it("opens Board at work:board and Notes at library:notes", () => {
    const slot = (id: string) => PHONE_BAR.find((s) => s.id === id)!;
    expect([slot("board").hub, slot("board").view]).toEqual(["work", "board"]);
    expect([slot("notes").hub, slot("notes").view]).toEqual(["library", "notes"]);
  });

  it("opens Home and Chat at their hubs without a view", () => {
    expect([PHONE_BAR[0].hub, PHONE_BAR[0].view]).toEqual(["home", undefined]);
    expect([PHONE_BAR[1].hub, PHONE_BAR[1].view]).toEqual(["chat", undefined]);
  });

  it("only targets views the hubs have", () => {
    for (const s of PHONE_BAR) {
      if (s.view !== undefined) expect(viewsOf(s.hub)).toContain(s.view);
    }
  });
});

describe("MORE_HUBS", () => {
  it("is apps, agents, system, library in that order", () => {
    expect([...MORE_HUBS]).toEqual(["apps", "agents", "system", "library"]);
  });

  it("leaves no hub unreachable from the phone", () => {
    const reachable = new Set<string>([...PHONE_BAR.map((s) => s.hub), ...MORE_HUBS]);
    for (const hub of HUB_VIEWS) expect(reachable.has(hub.id), hub.id).toBe(true);
  });
});

describe("isNotes", () => {
  it.each([
    ["library", "notes", true],
    ["library", "knowledge", false],
    ["library", "journal", false],
    ["work", "board", false],
  ] as const)("%s:%s is %s", (hub, view, expected) => {
    expect(isNotes(hub, view)).toBe(expected);
  });
});

describe("litSlot", () => {
  const expected = (hub: HubId, view: string) => {
    if (hub === "home") return "home";
    if (hub === "chat") return "chat";
    if (hub === "work") return "board";
    if (hub === "library" && view === "notes") return "notes";
    return "more";
  };

  it.each(HUB_VIEWS.flatMap((h) => h.views.map((v) => [h.id, v.id] as const)))(
    "%s:%s lights the right slot",
    (hub, view) => {
      expect(litSlot(hub, view)).toBe(expected(hub, view));
    },
  );

  it.each([
    ["home", "home", "home"],
    ["chat", "list", "chat"],
    ["chat", "conversation", "chat"],
    ["work", "now", "board"],
    ["work", "projects", "board"],
    ["work", "board", "board"],
    ["work", "plans", "board"],
    ["library", "notes", "notes"],
    ["library", "knowledge", "more"],
    ["library", "journal", "more"],
    ["apps", "finance", "more"],
    ["apps", "apps", "more"],
    ["agents", "runs", "more"],
    ["agents", "mcp", "more"],
    ["system", "homelab", "more"],
    ["system", "integrations", "more"],
  ] as const)("%s:%s lights %s", (hub, view, slot) => {
    expect(litSlot(hub, view)).toBe(slot);
  });
});

describe("moreHub", () => {
  it.each([
    ["apps", "finance", "apps"],
    ["apps", "apps", "apps"],
    ["agents", "runs", "agents"],
    ["agents", "mcp", "agents"],
    ["system", "homelab", "system"],
    ["system", "usage", "system"],
    ["library", "knowledge", "library"],
    ["library", "journal", "library"],
  ] as const)("%s:%s names %s", (hub, view, named) => {
    expect(moreHub(hub, view)).toBe(named);
  });

  it.each([
    ["home", "home"],
    ["chat", "list"],
    ["chat", "conversation"],
    ["work", "now"],
    ["work", "projects"],
    ["work", "board"],
    ["work", "plans"],
    ["library", "notes"],
  ] as const)("%s:%s names nothing", (hub, view) => {
    expect(moreHub(hub, view)).toBeNull();
  });

  it("only ever names a hub listed in MORE_HUBS", () => {
    for (const h of HUB_VIEWS) {
      for (const v of h.views) {
        const named = moreHub(h.id, v.id);
        if (named !== null) expect(MORE_HUBS).toContain(named);
      }
    }
  });
});

describe("isHere", () => {
  const slot = (id: string) => PHONE_BAR.find((s) => s.id === id)!;
  it.each<[string, HubId, string, boolean]>([
    ["board", "work", "board", true],
    ["board", "work", "projects", false],
    ["board", "work", "now", false],
    ["notes", "library", "notes", true],
    ["notes", "library", "journal", false],
    ["home", "home", "home", true],
    ["chat", "chat", "conversation", true],
    ["chat", "home", "home", false],
  ])("a tap on %s from %s:%s is a retap: %s", (id, hub, view, here) => {
    expect(isHere(slot(id), hub, view)).toBe(here);
  });
});
