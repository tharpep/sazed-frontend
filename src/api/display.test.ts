import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("./client", () => ({ gatewayFetch: vi.fn() }));

import { gatewayFetch } from "./client";
import { fetchTasksDueToday } from "./display";

const task = (id: string, due: string) => ({ id, title: id, status: "needsAction", due, list_name: "Tasks" });

describe("fetchTasksDueToday west of UTC", () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllEnvs();
    vi.mocked(gatewayFetch).mockReset();
  });

  it("returns the task due today and leaves out tomorrow's", async () => {
    vi.stubEnv("TZ", "America/New_York");
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date(2026, 11, 10, 9));
    expect(new Date().getTimezoneOffset()).toBe(300);
    const tasks = [task("today", "2026-12-10T00:00:00.000Z"), task("tomorrow", "2026-12-11T00:00:00.000Z")];
    vi.mocked(gatewayFetch).mockImplementation(async (path) =>
      path === "/tasks/lists" ? { lists: [{ id: "l1", title: "Tasks" }] } : { tasks, count: tasks.length }
    );

    const due = await fetchTasksDueToday();

    expect(due.tasks.map((t) => t.id)).toEqual(["today"]);
    expect(due.count).toBe(1);
  });
});
