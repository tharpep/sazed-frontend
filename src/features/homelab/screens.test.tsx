import type { ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import type { Service } from "@/api/homelab";

import { MachineBox } from "./machine/MachineBox";
import { buildMachine } from "./machine/model";
import { ServiceSheet } from "./ServiceSheet";

vi.mock("@/components/shell/DetailPanel", () => ({
  DetailPanel: ({ description, footer, children }: Record<"description" | "footer" | "children", ReactNode>) => (
    <div>
      {description}
      {children}
      {footer}
    </div>
  ),
}));

const NOW = Date.UTC(2026, 11, 10, 9, 0);
const at = (ms: number) => new Date(ms).toISOString();

const service = (id: string, container: number): Service => ({
  id,
  name: id,
  group: "apps",
  container,
  lifecycle: "active",
  description: "",
  open_url: null,
  icon: null,
  depends_on: [],
  repo: null,
  private: false,
  live: { up: true, detail: null, latency_ms: 5, checked_at: at(NOW), checked_ok: true, container_status: "running" },
  state: { since: at(NOW - 3 * 3_600_000), maintenance_until: null, in_maintenance: false, muted: false, notes: null },
});

describe("a service's sheet in the list", () => {
  const sheet = (container: number, old = false) =>
    renderToStaticMarkup(<ServiceSheet service={service("alpha", container)} shownServices={[]} now={NOW} old={old} onClose={() => {}} onChanged={() => {}} />);

  it("offers a restart, except for container 108", () => {
    expect(sheet(200)).toContain("Restart CT 200");
    expect(sheet(108)).not.toMatch(/(Restart|Start) CT/);
    expect(sheet(108)).toContain("It can&#x27;t be restarted from here.");
  });

  it("never says up on an old check, also without a description", () => {
    expect(sheet(200)).toContain("Up 3h");
    expect(sheet(200, true)).toContain("Was up at the last check");
    expect(sheet(200, true)).not.toMatch(/>Up|Up 3h/);
  });
});

describe("what a box on the map is called aloud", () => {
  const boxes = (missed: boolean) => {
    const services = { poller_running: true, last_cycle_at: at(NOW), state_available: true, summary: { up: 0, down: 0, unknown: 0 }, services: [service("alpha", 200), service("beta", 201), service("gamma", 201)] };
    const machine = buildMachine({ services, map: null, host: null, storage: null }, false, {}, NOW, {}, missed);
    return machine.boxes.map((box) => renderToStaticMarkup(<MachineBox box={box} stale={machine.stale} selected={null} lit={null} onOpen={() => {}} />)).join("");
  };

  it("is up while the checks are fresh", () => {
    expect(boxes(false)).toContain('<span class="sr-only">up</span>');
    expect(boxes(false)).toContain('aria-label="beta, up"');
  });

  it("is only what it was after a failed refresh", () => {
    expect(boxes(true)).toContain('<span class="sr-only">was up at the last check</span>');
    expect(boxes(true)).toContain('aria-label="beta, was up at the last check"');
  });
});
