import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { Automation, AutomationDetail, RunStatus } from "@/api/automations";
import { BLANK, hasEdits, toForm } from "./form";
import { ago, describeCron, nextParts } from "./format";
import { groupAutomations } from "./grouping";

const NY = "America/New_York";

function automation(id: string, over: Partial<Automation> = {}): Automation {
  return {
    id,
    name: id,
    description: "",
    enabled: true,
    trigger: { type: "cron", cron: "0 8 * * *", timezone: NY },
    action: { type: "sazed_prompt", prompt: "Say hello" },
    outputs: { pushover: null, journal: null, skip_if_nothing: false },
    created_by: "console",
    next_run_at: null,
    last_run_at: null,
    upcoming: [],
    last_status: null,
    ...over,
  };
}

const ended = (id: string, last_status: RunStatus, over: Partial<Automation> = {}) => automation(id, { last_status, ...over });
const ids = (items: Automation[]) => items.map((a) => a.id);

describe("groupAutomations", () => {
  it("puts approvals first, then failures, then missed runs, newest first", () => {
    const { waiting } = groupAutomations([
      ended("missed", "missed"),
      ended("old-failure", "error", { last_run_at: "2026-12-20T08:00:00Z" }),
      ended("new-failure", "error", { last_run_at: "2026-12-23T08:00:00Z" }),
      ended("approval", "needs_approval"),
    ]);
    expect(ids(waiting)).toEqual(["approval", "new-failure", "old-failure", "missed"]);
  });

  it("keeps a paused failure waiting and a paused missed run paused", () => {
    const groups = groupAutomations([ended("failed", "error", { enabled: false }), ended("missed", "missed", { enabled: false })]);
    expect(ids(groups.waiting)).toEqual(["failed"]);
    expect(ids(groups.paused)).toEqual(["missed"]);
  });

  it("orders what is next by time, with the unscheduled last", () => {
    const { upNext } = groupAutomations([
      automation("never"),
      automation("later", { next_run_at: "2026-12-25T12:00:00Z" }),
      ended("sooner", "success", { next_run_at: "2026-12-25T08:00:00Z" }),
    ]);
    expect(ids(upNext)).toEqual(["sooner", "later", "never"]);
  });

  it("puts every automation in exactly one group", () => {
    const statuses: (RunStatus | null)[] = [null, "running", "success", "skipped", "needs_approval", "error", "missed"];
    const items = statuses.flatMap((s) => [true, false].map((enabled) => automation(`${s}-${enabled}`, { last_status: s, enabled })));
    const { waiting, upNext, paused } = groupAutomations(items);
    expect(ids([...waiting, ...upNext, ...paused]).sort()).toEqual(ids(items).sort());
  });
});

describe("unsaved edits", () => {
  it("ignores spaces around text and counts every other change", () => {
    expect(hasEdits(BLANK, BLANK)).toBe(false);
    expect(hasEdits({ ...BLANK, cron: " 0 8 * * * " }, BLANK)).toBe(false);
    for (const [key, value] of Object.entries(BLANK)) {
      const changed = typeof value === "boolean" ? !value : `${value}x`;
      expect(hasEdits({ ...BLANK, [key]: changed }, BLANK), key).toBe(true);
    }
  });

  it("starts from the saved prompt", () => {
    expect(toForm({ ...automation("brief"), runs: [] }).prompt).toBe("Say hello");
  });

  it("starts from the saved automation, with no prompt for one that calls the gateway", () => {
    const saved: AutomationDetail = {
      ...automation("ping", { action: { type: "gateway_call", method: "GET", path: "/health" }, outputs: { pushover: {}, journal: null, skip_if_nothing: true } }),
      runs: [],
    };
    expect(toForm(saved)).toEqual({ name: "ping", cron: "0 8 * * *", timezone: NY, prompt: "", notify: true, journal: false, skip: true, enabled: true });
  });
});

describe("words for times", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-24T17:00:00Z"));
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it.each([
    ["0 8 * * *", "Every day at 8:00 AM"],
    ["0 8 * * 1-5", "Weekdays at 8:00 AM"],
    ["30 18 * * 1", "Mondays at 6:30 PM"],
    ["0 8 * * 1,3,5", "Mondays, Wednesdays and Fridays at 8:00 AM"],
    ["0 9 * * 7", "Sundays at 9:00 AM"],
    ["0 8 * * 1-3", "0 8 * * 1-3"],
  ])("says %s as %s", (cron, words) => {
    expect(describeCron(cron)).toBe(words);
  });

  it.each([
    ["2026-12-24T23:00:00Z", "Today", "6:00 PM"],
    ["2026-12-25T04:30:00Z", "Today", "11:30 PM"],
    ["2026-12-25T13:00:00Z", "Tomorrow", "8:00 AM"],
    ["2026-12-28T13:00:00Z", "Monday", "8:00 AM"],
    ["2026-12-31T13:00:00Z", "Dec 31", "8:00 AM"],
    ["2027-01-04T13:00:00Z", "Jan 4, 2027", "8:00 AM"],
  ])("names %s as %s in the automation's timezone", (iso, day, time) => {
    expect(nextParts(iso, NY)).toEqual({ day, time });
  });

  it.each([
    [20, "just now"],
    [59 * 60, "59 min ago"],
    [47 * 3600, "47 h ago"],
    [48 * 3600, "2 days ago"],
  ])("%s seconds back reads as %s", (seconds, words) => {
    expect(ago(new Date(Date.now() - seconds * 1000).toISOString())).toBe(words);
  });
});
