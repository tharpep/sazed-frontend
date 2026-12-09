// @vitest-environment happy-dom
import { createElement, type ComponentType } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import type { Project } from "@/api/projects";
import * as samples from "@/mock/projectSamples";

import { getWidget } from "./catalog";
import { ProjectsWidget } from "./ProjectsWidget";
import { ProjectWidget } from "./ProjectWidget";

const listSchema = getWidget("ProjectsWidget")!.props;
const oneSchema = getWidget("ProjectWidget")!.props;
const list = (s: object) => (listSchema.parse(s) as { projects: Project[] }).projects;
const one = (s: object) => oneSchema.parse(s) as Project;

function draw<P extends object>(component: ComponentType<P>, props: P): HTMLElement {
  const host = document.createElement("div");
  host.innerHTML = renderToStaticMarkup(createElement(component, props));
  return host;
}

const rows = (el: HTMLElement) => [...el.querySelectorAll<HTMLElement>("[data-project-row]")];
const state = (el: Element) => el.querySelector("[data-state]")?.textContent;
const squares = (el: HTMLElement) => [...el.querySelectorAll<HTMLElement>("[data-step]")];

describe("project card samples", () => {
  it("parse through the gateway's summary shape", () => {
    for (const s of [samples.projectsReal, samples.projectsWaiting, samples.projectsEmpty, samples.projectsLong, samples.projectsOversized]) {
      expect(listSchema.safeParse(s).success).toBe(true);
    }
    for (const s of [samples.projectReal, samples.projectEmpty, samples.projectWaiting, samples.projectLong, samples.projectOversized]) {
      expect(oneSchema.safeParse(s).success).toBe(true);
    }
  });
});

describe("Projects card", () => {
  const Card = getWidget("ProjectsWidget")!.component as ComponentType<{ projects: Project[] }>;

  it("cuts the card path to five rows and names what it hid", () => {
    const el = draw(Card, { projects: list(samples.projectsReal) });
    expect(rows(el)).toHaveLength(5);
    expect(el.textContent).toContain("+14 more, by rank · Obscura paused");
    expect(el.textContent).toContain("19 projects · 3 in flight · none waiting on you");
  });

  it("puts each row's state on its right: running, steps done, needs you", () => {
    const real = rows(draw(Card, { projects: list(samples.projectsReal) }));
    expect(state(real[0])).toBe("5/9");
    expect(state(real[1])).toBe("running");
    expect(real[1].textContent).toContain("Step 6: One stack: join worker jobs and dispatch");
    const waiting = draw(Card, { projects: list(samples.projectsWaiting) });
    expect(state(rows(waiting)[2])).toBe("needs you");
    expect(waiting.textContent).toContain("3 in flight · 1 waiting on you");
  });

  it("lists every project with no limit, as the console page does", () => {
    const el = draw(ProjectsWidget, { projects: list(samples.projectsOversized), onOpen: () => {} });
    expect(rows(el)).toHaveLength(60);
    expect(el.textContent).not.toContain("more, by rank");
    expect(rows(el).every((r) => r.querySelector("button"))).toBe(true);
  });

  it("reads one line when there are no projects", () => {
    expect(draw(ProjectsWidget, { projects: [] }).textContent).toContain("No projects yet");
  });

  it("keeps the Parked fold under a 0 active header when every project is parked", () => {
    const parked = list(samples.projectsReal)
      .slice(0, 2)
      .map((project) => ({ project, quiet: "quiet 40 days" }));
    const el = draw(ProjectsWidget, { projects: [], parked });
    expect(el.textContent).not.toContain("No projects yet");
    expect(el.textContent).toContain("0 active");
    expect(el.textContent).toContain("Parked");
  });

  it("counts a parked project's waiting step in the header", () => {
    const waiting = list(samples.projectsWaiting)[2];
    const el = draw(ProjectsWidget, { projects: [], parked: [{ project: waiting, quiet: "quiet 40 days" }] });
    expect(el.textContent).toContain("1 waiting");
  });
});

describe("Project card", () => {
  it("draws the H card with no ladder in a card host", () => {
    const el = draw(ProjectWidget, one(samples.projectReal));
    expect(state(el)).toBe("running");
    expect(el.querySelector("[data-tail]")?.textContent).toBe("· step 6 of 11 in flight");
    expect(el.textContent).toContain("5 done · 2 running · 8 next");
    expect(squares(el).map((s) => s.textContent)).toEqual(["1", "2", "3", "4", "5", "6", "7", "8", "9", "10", "11"]);
    expect(el.querySelector("button")).toBeNull();
  });

  it("keeps the step position beside a title too long for the card", () => {
    const el = draw(ProjectWidget, one(samples.projectLong));
    const title = el.querySelector("[data-tail]")!.previousElementSibling!;
    expect(title.className).toContain("truncate");
    expect(el.querySelector("[data-tail]")?.textContent).toBe("· step 3 of 5 in flight");
  });

  it("shrinks the squares and drops their numbers past 24 steps", () => {
    const el = draw(ProjectWidget, one(samples.projectOversized));
    expect(squares(el)).toHaveLength(40);
    expect(squares(el).every((s) => s.textContent === "")).toBe(true);
    expect(squares(el).filter((s) => s.dataset.step === "blocked").every((s) => s.className.includes("bg-card-err-fill"))).toBe(true);
  });

  it("fills a next step and leaves a planned one hollow", () => {
    const steps = squares(draw(ProjectWidget, one(samples.projectReal)));
    expect(steps[7].dataset.step).toBe("next");
    expect(steps[7].className).toContain("bg-card-ink-3/30");
    expect(steps[8].dataset.step).toBe("planned");
    expect(steps[8].className).not.toMatch(/\bbg-/);
  });

  it("says when a step waits on Pryce", () => {
    const el = draw(ProjectWidget, one(samples.projectWaiting));
    expect(state(el)).toBe("needs you");
    expect(el.querySelector("[data-tail]")?.textContent).toBe("· step 3 of 5 needs you");
    expect(el.textContent).toContain("waiting on you");
  });

  it("draws a back link and no ladder with onBack alone", () => {
    const el = draw(ProjectWidget, { ...one(samples.projectReal), onBack: () => {} });
    expect(el.querySelector("button")?.textContent).toBe("Projects");
    expect(el.textContent).toContain("step 6 of 11 in flight");
    expect(el.textContent).not.toContain("1 to 5 done");
  });

  it("keeps the ladder and card lists under the card in the console", () => {
    const el = draw(ProjectWidget, { ...one(samples.projectReal), onBack: () => {}, onOpenCard: () => {} });
    expect(el.textContent).toContain("1 to 5 done");
    expect([...el.querySelectorAll("h3")].map((h) => h.textContent)).toEqual(["In flight 0", "Needs you 0", "Next 0"]);
  });

  it("says a project with no steps has none, once", () => {
    const text = draw(ProjectWidget, one(samples.projectEmpty)).textContent!.toLowerCase();
    expect(text.split("no steps yet")).toHaveLength(2);
  });
});
