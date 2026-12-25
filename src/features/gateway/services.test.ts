import { describe, expect, it } from "vitest";

import type { AuditMetrics } from "@/api/audit";
import type { IntegrationStatus, Integrations } from "@/api/gateway";
import { headline, percent, serviceRows, uptime } from "./services";

const KEYS = [
  "google_calendar", "google_email", "google_tasks", "google_storage", "pushover", "anthropic", "openrouter",
  "proxmox", "tavily", "github", "gnews", "google_maps", "knowledge_base", "database",
];
const ok: IntegrationStatus = { connected: true, status: "ok", last_check: null };
const off = (status: string): IntegrationStatus => ({ connected: false, status, last_check: null });
const reported = (over: Integrations = {}): Integrations => ({ ...Object.fromEntries(KEYS.map((k) => [k, ok])), ...over });
const row = (name: string, over: Integrations) => serviceRows(reported(over)).find((r) => r.name === name)!;

function metrics(errors: number[]): AuditMetrics {
  return {
    since: "2026-12-24T00:00:00Z",
    llm: { total_calls: 0, total_input_tokens: 0, total_output_tokens: 0, total_cost_usd: 0, by_model: {}, by_purpose: {} },
    tools: {
      total_calls: 100,
      success_rate: 0.9,
      duration_ms_p50: 1,
      duration_ms_p95: 2,
      top_by_call_count: [],
      top_by_error_count: errors.map((count, i) => ({ tool_name: `tool_${i}`, count })),
    },
  };
}

describe("serviceRows", () => {
  it("has a service for every key the gateway reports", () => {
    const covered = serviceRows(reported()).flatMap((r) => r.keys);
    expect(covered.sort()).toEqual([...KEYS].sort());
  });

  it("judges Google by its worst part", () => {
    const google = row("Google Workspace", { google_tasks: off("not authenticated (no refresh token)") });
    expect(google.state).toBe("off");
    expect(google.problem).toMatch(/^Not signed in\. Calendar/);
  });

  it.each([
    ["Anthropic", "anthropic", "api key not configured", "No API key."],
    ["Pushover", "pushover", "credentials not configured", "No credentials."],
    ["GitHub", "github", "token not configured", "No token."],
    ["Proxmox", "proxmox", "host or read token not configured", "No host or read token."],
    ["Knowledge base", "knowledge_base", "KB_SERVICE_URL not configured", "No address."],
    ["Postgres", "database", "DATABASE_URL not configured", "No address."],
    ["Tavily", "tavily", "something new", "Something new."],
  ])("says in plain words why %s is off", (name, key, status, reason) => {
    expect(row(name, { [key]: off(status) }).problem.startsWith(`${reason} `)).toBe(true);
  });

  it("says Claude calls move to OpenRouter only when OpenRouter is set up", () => {
    const missing = off("api key not configured");
    expect(row("Anthropic", { anthropic: missing }).problem).toMatch(/go to OpenRouter instead\.$/);
    expect(row("Anthropic", { anthropic: missing, openrouter: missing }).problem).toMatch(/won't work\.$/);
  });

  it("flags a read-only Proxmox as limited, not off", () => {
    expect(row("Proxmox", { proxmox: { ...ok, status: "read-only (no power token)" } }).state).toBe("limited");
  });

  it("flags a service the gateway left out", () => {
    const { github: _left, ...rest } = reported();
    expect(serviceRows(rest).find((r) => r.name === "GitHub")!.state).toBe("unreported");
  });
});

describe("headline", () => {
  it.each([
    ["everything set up", reported(), "All 11 services are set up."],
    ["one off", reported({ gnews: off("api key not configured") }), "GNews isn't set up."],
    ["one limited", reported({ proxmox: { ...ok, status: "read-only (no power token)" } }), "Proxmox is limited."],
    ["two off", reported({ gnews: off("x"), tavily: off("x") }), "2 of 11 services need a look."],
    ["nothing set up", Object.fromEntries(KEYS.map((k) => [k, off("x")])), "No services are set up."],
    ["nothing reported", {}, "11 of 11 services need a look."],
  ])("%s", (_case, integrations, expected) => {
    expect(headline(serviceRows(integrations), null)).toBe(expected);
  });

  it("adds failed calls, and says at least when the list is cut at ten tools", () => {
    const rows = serviceRows(reported());
    expect(headline(rows, metrics([]))).toBe("All 11 services are set up.");
    expect(headline(rows, metrics([1]))).toMatch(/ 1 tool call failed\.$/);
    expect(headline(rows, metrics(Array(10).fill(200)))).toMatch(/ At least 2,000 tool calls failed\.$/);
  });
});

it("never rounds a failure away", () => {
  expect(percent(0.9999)).toBe("99.9%");
  expect(percent(1)).toBe("100%");
});

it.each([
  [42, "gateway up 42 s"],
  [3599, "gateway up 59 min"],
  [86_399, "gateway up 23 h"],
  [86_400, "gateway up 1 day"],
  [486_000, "gateway up 5 days"],
])("says %i seconds as %s", (seconds, expected) => {
  expect(uptime(seconds)).toBe(expected);
});
