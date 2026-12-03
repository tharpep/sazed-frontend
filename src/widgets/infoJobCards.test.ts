// @vitest-environment happy-dom
import { createElement, type ComponentType } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";

import * as s from "@/mock/infoJobSamples";

import { getWidget } from "./catalog";
import { clipLongText, mount, toggleLabels } from "./clampHarness";
import { elapsedText, JobWidget, lifecycle } from "./JobWidget";

const JOB_STATUSES = ["needs_approval", "queued", "running", "needs_input", "paused", "succeeded", "failed", "cancelled", "timed_out"];

function draw(name: string, props: object): HTMLElement {
  const def = getWidget(name)!;
  const host = document.createElement("div");
  host.innerHTML = renderToStaticMarkup(createElement(def.component as ComponentType<object>, def.props.parse(props) as object));
  return host;
}

const cells = (el: HTMLElement) =>
  [...el.querySelectorAll<HTMLElement>("[data-cell]")].map((c) => `${c.dataset.cell}:${c.dataset.state}${c.dataset.tone ? `:${c.dataset.tone}` : ""}`);

describe("info and job card props", () => {
  it("parse every fixture", () => {
    for (const p of [s.infoReal, s.infoEmpty, s.infoLong, s.infoOversized]) expect(getWidget("InfoCard")!.props.safeParse(p).success).toBe(true);
    for (const p of [s.jobRunning, s.jobWaiting, s.jobSucceeded, s.jobFailed, s.jobLong, s.jobOversized]) {
      expect(getWidget("JobWidget")!.props.safeParse(p).success).toBe(true);
    }
  });

  it("parse job_status and list_jobs as the gateway sends them today, extra keys included", () => {
    const id = "3e9c6f41-405d-4f88-a143-9d0e1f2a3b44";
    const job = { job_id: id, status: "failed", kind: "research", model: "m", title: "t", error: "e", open_url: `https://sazed.tail77c590.ts.net/?open=job:${id}`, tools: 0, output_is_data: "x" };
    expect(getWidget("JobWidget")!.props.safeParse(job).success).toBe(true);
    const row = { job_id: id, kind: "research", status: "failed", title: "t", created_at: "2026-12-01T12:00:02+00:00", preview: "p", open_url: job.open_url };
    expect((getWidget("JobsWidget")!.props.parse({ jobs: [row] }) as { jobs: { open_url: string }[] }).jobs[0].open_url).toBe(job.open_url);
  });

  it("refuse a negative elapsed_s or tools, a fractional tools and a max of 0", () => {
    for (const bad of [{ elapsed_s: -1 }, { tools: -1 }, { tools: 1.5 }]) expect(getWidget("JobWidget")!.props.safeParse({ ...s.jobRunning, ...bad }).success).toBe(false);
    expect(getWidget("InfoCard")!.props.safeParse({ title: "x", stats: [{ label: "a", value: "1", value_num: 1, max: 0 }] }).success).toBe(false);
  });
});

describe("InfoCard", () => {
  it("draws a meter only for a stat with both value_num and max", () => {
    const el = draw("InfoCard", {
      title: "x",
      stats: [
        { label: "both", value: "3", value_num: 3, max: 4 },
        { label: "num only", value: "3", value_num: 3 },
        { label: "max only", value: "3", max: 4 },
        { label: "neither", value: "3" },
      ],
    });
    const meters = [...el.querySelectorAll<HTMLElement>("[data-stat]")].map((st) => [st.dataset.stat, st.querySelector("[data-meter]")?.getAttribute("data-meter") ?? null]);
    expect(meters).toEqual([["both", "0.750"], ["num only", null], ["max only", null], ["neither", null]]);
  });

  it("caps a meter over its max at full", () => {
    expect(draw("InfoCard", s.infoLong).querySelectorAll("[data-meter]")[1].getAttribute("data-meter")).toBe("1.000");
  });

  it("colours an ok stat and an ok row's dot with the ok tokens", () => {
    const el = draw("InfoCard", s.infoReal);
    const read = el.querySelector('[data-stat="read"]')!;
    expect(read.firstElementChild!.className).toContain("text-card-ok");
    expect(read.querySelector("[data-meter] i")!.className).toContain("bg-card-ok-fill");
    expect(el.querySelector('[data-row="A field guide to clouds"] .bg-card-ok-fill')).not.toBeNull();
    expect(el.querySelector('[data-stat="reading"] [data-meter] i')!.className).toContain("bg-card-info-fill");
  });

  it("lets labels and values wrap instead of crushing them", () => {
    const el = draw("InfoCard", s.infoLong);
    for (const row of el.querySelectorAll<HTMLElement>("[data-row]")) {
      expect(row.className).toContain("flex-wrap");
      const [label, value] = [...row.children].filter((c) => !c.className.includes("flex-none"));
      expect(label.className).toContain("min-w-[140px]");
      expect(label.className).toContain("[overflow-wrap:anywhere]");
      expect(label.className).not.toContain("truncate");
      expect(value.className).toMatch(/max-w-full|basis-full/);
    }
    expect(el.querySelector("[data-stat] div + div")!.className).toContain("[overflow-wrap:anywhere]");
  });

  it("draws dots only when a row carries a tone", () => {
    const el = draw("InfoCard", { title: "x", rows: [{ label: "a", value: "1" }, { label: "b" }] });
    expect(el.querySelectorAll(".rounded-full")).toHaveLength(0);
    expect(el.textContent).toBe("xa1b");
  });
});

describe("JobWidget", () => {
  it("draws each status at its own place on the track", () => {
    const tracks = Object.fromEntries(JOB_STATUSES.map((st) => [st, cells(draw("JobWidget", { status: st, kind: "code_task", title: "t" }))]));
    expect(tracks).toEqual({
      needs_approval: ["Approve:current:warn", "Queued:planned", "Running:planned", "Done:planned"],
      queued: ["Approve:done:ok", "Queued:current:info", "Running:planned", "Done:planned"],
      running: ["Approve:done:ok", "Queued:done:ok", "Running:current:info", "Done:planned"],
      needs_input: ["Approve:done:ok", "Queued:done:ok", "Running:done:ok", "Question:current:warn", "Done:planned"],
      paused: ["Approve:done:ok", "Queued:done:ok", "Running:done:ok", "Paused:current:warn", "Done:planned"],
      succeeded: ["Approve:done:ok", "Queued:done:ok", "Running:done:ok", "Done:current:ok"],
      failed: ["Approve:done:ok", "Queued:done:ok", "Running:done:ok", "Failed:current:err"],
      cancelled: ["Approve:planned", "Queued:planned", "Running:planned", "Cancelled:current:mut"],
      timed_out: ["Approve:done:ok", "Queued:done:ok", "Running:done:ok", "Timed out:current:err"],
    });
  });

  it("marks no earlier cell on a job cancelled before it ran, and marks them done on one cancelled while running", () => {
    const rejected = { status: "cancelled", kind: "code_task", title: "t", tools: 0 };
    expect(cells(draw("JobWidget", rejected))).toEqual(["Approve:planned", "Queued:planned", "Running:planned", "Cancelled:current:mut"]);
    const stopped = { ...rejected, recent_steps: ["Read: src/a.ts"], tools: 3 };
    expect(cells(draw("JobWidget", stopped))).toEqual(["Approve:done:ok", "Queued:done:ok", "Running:done:ok", "Cancelled:current:mut"]);
    expect(cells(draw("JobWidget", { ...rejected, recent_steps: ["Read: src/a.ts"] }))[2]).toBe("Running:done:ok");
    expect(cells(draw("JobWidget", { ...rejected, pr_url: "https://github.com/example/example-app/pull/1" }))[2]).toBe("Running:done:ok");
    expect(cells(draw("JobWidget", { ...rejected, status: "failed" }))[2]).toBe("Running:done:ok");
  });

  it("leaves Approve off a job that never waits for approval, and names an unknown status", () => {
    expect(lifecycle("running", "research").map((c) => c.label)).toEqual(["Queued", "Running", "Done"]);
    const el = draw("JobWidget", { status: "a_new_status", kind: "research" });
    expect(cells(el)).toEqual(["Queued:planned", "Running:planned", "Done:planned"]);
    expect(el.textContent).toContain("a_new_status");
  });

  it("shows the question callout only on needs_input", () => {
    for (const st of JOB_STATUSES) {
      const el = draw("JobWidget", { ...s.jobWaiting, status: st });
      expect(el.querySelector("[data-question]") != null, st).toBe(st === "needs_input");
    }
    expect(draw("JobWidget", s.jobWaiting).querySelector("[data-question]")!.textContent).toContain(
      "Keep the old helper names as aliases for one release, or rename every caller now?"
    );
  });

  it("links to the console only when open_url opens this job", () => {
    const href = (p: object) => [...draw("JobWidget", p).querySelectorAll("a")].find((a) => a.textContent === "Open in console")?.getAttribute("href") ?? null;
    expect(href(s.jobRunning)).toBe(`https://sazed.tail77c590.ts.net/?open=job:${s.jobRunning.job_id}`);
    expect(href({ ...s.jobRunning, open_url: `https://sazed.tail77c590.ts.net/?open=job:${s.jobWaiting.job_id}` })).toBeNull();
    expect(href({ ...s.jobRunning, open_url: `https://sazed.tail77c590.ts.net/?open=service:${s.jobRunning.job_id}` })).toBeNull();
    expect(href({ ...s.jobRunning, open_url: `http://sazed.tail77c590.ts.net/?open=job:${s.jobRunning.job_id}` })).toBeNull();
    expect(href({ ...s.jobRunning, job_id: null })).toBeNull();
  });

  it("prints elapsed as run time, and for a question as the run that stopped to ask", () => {
    expect(draw("JobWidget", s.jobRunning).querySelector("[data-elapsed]")!.textContent).toBe("49 min");
    expect(draw("JobWidget", s.jobWaiting).querySelector("[data-elapsed]")!.textContent).toBe("ran 49 min");
    expect([elapsedText("running", 30), elapsedText("running", 8 * 3600), elapsedText("needs_input", 3 * 86400), elapsedText("running", null)]).toEqual([
      "<1 min",
      "8 h",
      "ran 3 d",
      null,
    ]);
  });

  it("shows the error line only on failed and timed_out", () => {
    for (const st of JOB_STATUSES) {
      const el = draw("JobWidget", { ...s.jobFailed, status: st });
      expect(el.querySelector("[data-error]") != null, st).toBe(st === "failed" || st === "timed_out");
    }
    expect(draw("JobWidget", s.jobFailed).querySelector("[data-error]")!.textContent).toBe(s.jobFailed.error);
  });

  it("names why a paused job stopped, and only on a paused job", () => {
    const paused = { ...s.jobRunning, status: "paused", pause_reason: "tool_cap" };
    expect(draw("JobWidget", paused).querySelector("[data-pause]")!.textContent).toBe("Paused at its tool-call cap. resume_job continues it.");
    const pauseText = (reason: string) => draw("JobWidget", { ...paused, pause_reason: reason }).querySelector("[data-pause]")!.textContent;
    expect(["timed_out", "shutdown", "rate_limit", "a_new_reason"].map(pauseText)).toEqual([
      "Paused at its time limit. resume_job continues it.",
      "Paused when the worker restarted. resume_job continues it.",
      "Paused at a usage limit; it resumes on its own.",
      "Paused: a new reason.",
    ]);
    expect(draw("JobWidget", { ...paused, status: "running" }).querySelector("[data-pause]")).toBeNull();
    expect(draw("JobWidget", { ...paused, pause_reason: null }).querySelector("[data-pause]")).toBeNull();
  });

  it("draws no empty pill for an empty status and falls back to the kind for an empty title", () => {
    const el = draw("JobWidget", { status: "", kind: "research", title: "", tools: 0 });
    expect(el.querySelector(".rounded-full")).toBeNull();
    expect(el.querySelector("[data-tools]")!.textContent).toBe("0 tools");
    expect(el.querySelector(".line-clamp-3")!.textContent).toBe("Research");
  });

  it("keeps huge header numbers in truncating boxes so the kind label stays", () => {
    const el = draw("JobWidget", { ...s.jobRunning, elapsed_s: 1e15, tools: Number.MAX_SAFE_INTEGER });
    for (const sel of ["[data-elapsed]", "[data-tools]"]) expect(el.querySelector(sel)!.className).toMatch(/max-w-\d+ truncate/);
    expect(el.textContent).toContain("Code task");
  });

  it("shows tools as a count", () => {
    expect(draw("JobWidget", s.jobFailed).querySelector("[data-tools]")!.textContent).toBe("0 tools");
    expect(draw("JobWidget", s.jobWaiting).querySelector("[data-tools]")!.textContent).toBe("14 tools");
    expect(draw("JobWidget", { ...s.jobWaiting, tools: 1 }).querySelector("[data-tools]")!.textContent).toBe("1 tool");
    expect(draw("JobWidget", s.jobOversized).querySelector("[data-tools]")!.textContent).toBe("12,000 tools");
    expect(draw("JobWidget", s.jobRunning).querySelector("[data-tools]")).toBeNull();
  });

  it("shows the last step, the PR and CI", () => {
    const el = draw("JobWidget", s.jobWaiting);
    expect([...el.querySelector("[data-last-step]")!.children].map((c) => c.textContent)).toEqual(["Read", "src/lib/dates.ts"]);
    expect(el.querySelector('a[href="https://github.com/example/example-app/pull/44"]')!.textContent).toBe("example-app#44");
    expect(el.querySelector("[data-ci]")!.textContent).toBe("CI passed");
    const bad = draw("JobWidget", { ...s.jobWaiting, pr_url: "javascript:alert(1)" });
    expect(bad.querySelector('a[href^="javascript"]')).toBeNull();
  });
});

describe("job question callout in a live DOM", () => {
  afterEach(() => vi.restoreAllMocks());

  it("puts a 5,000-character question behind Show full question, and a short one in full", () => {
    clipLongText();
    const long = mount(JobWidget, getWidget("JobWidget")!.props.parse(s.jobLong) as Parameters<typeof JobWidget>[0]);
    expect(toggleLabels(long.host)).toEqual(["Show full question"]);
    long.unmount();
    const short = mount(JobWidget, getWidget("JobWidget")!.props.parse(s.jobWaiting) as Parameters<typeof JobWidget>[0]);
    expect(toggleLabels(short.host)).toEqual([]);
    short.unmount();
  });
});
