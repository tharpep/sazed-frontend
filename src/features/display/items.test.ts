import { afterEach, describe, expect, it, vi } from "vitest";

import { nextUp } from "./items";
import type { DisplayFeed } from "./useDisplayFeed";

const NOW = new Date("2026-12-19T09:00:00");

function feed(approvals: number): DisplayFeed {
  return {
    events: [],
    tasksDue: [],
    mail: null,
    waiting: [],
    approvals,
    services: [],
    mediaFree: null,
    automations: [],
    weather: null,
    online: true,
  };
}

const approvalRows = (approvals: number) => nextUp(feed(approvals), NOW, 10).filter((i) => i.key === "approvals");

describe("nextUp approvals row", () => {
  it("reads 1 to approve for one", () => {
    expect(approvalRows(1)).toEqual([{ key: "approvals", when: "Approve", title: "1 to approve", tone: "attention" }]);
  });

  it("reads N to approve for several", () => {
    expect(approvalRows(3).map((i) => i.title)).toEqual(["3 to approve"]);
  });

  it("draws no row when nothing waits", () => {
    expect(approvalRows(0)).toEqual([]);
  });
});

describe("nextUp tasks west of UTC", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("calls today's task due and yesterday's overdue", () => {
    vi.stubEnv("TZ", "America/New_York");
    const task = (id: string, due: string) => ({ id, title: id, status: "needsAction", due, list_name: "Tasks" });
    const tasksDue = [task("today", "2026-12-19T00:00:00.000Z"), task("late", "2026-12-18T00:00:00.000Z")];

    const rows = nextUp({ ...feed(0), tasksDue }, new Date(2026, 11, 19, 9), 10);

    expect(rows.map((r) => [r.title, r.when])).toEqual([
      ["today", "Due"],
      ["late", "Overdue"],
    ]);
  });
});
