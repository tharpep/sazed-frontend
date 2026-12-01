import { createElement } from "react";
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
const rows = (html: string) => html.split("border-t border-card-line").length - 1;

describe("project card samples", () => {
  it("parse through the gateway's summary shape", () => {
    for (const s of [samples.projectsReal, samples.projectsEmpty, samples.projectsLong, samples.projectsOversized]) {
      expect(listSchema.safeParse(s).success).toBe(true);
    }
    for (const s of [samples.projectReal, samples.projectEmpty, samples.projectWaiting, samples.projectLong, samples.projectOversized]) {
      expect(oneSchema.safeParse(s).success).toBe(true);
    }
  });
});

describe("Projects card", () => {
  it("cuts the card path to five rows and names what it hid", () => {
    const Card = getWidget("ProjectsWidget")!.component;
    const html = renderToStaticMarkup(createElement(Card, { projects: list(samples.projectsReal) }));
    expect(rows(html)).toBe(5);
    expect(html).toContain("+14 more, by rank · Obscura paused");
    expect(html).toContain("19 projects");
    expect(html).toContain("3 in flight · none waiting on you");
    expect(html).toContain("Step 6: One stack: join worker jobs and dispatch");
  });

  it("lists every project with no limit, as the console page does", () => {
    const html = renderToStaticMarkup(createElement(ProjectsWidget, { projects: list(samples.projectsOversized), onOpen: () => {} }));
    expect(rows(html)).toBe(60);
    expect(html).not.toContain("more, by rank");
    expect(html).toContain("<button");
  });

  it("reads one line when there are no projects", () => {
    expect(renderToStaticMarkup(createElement(ProjectsWidget, { projects: [] }))).toContain("No projects yet");
  });
});

describe("Project card", () => {
  it("draws the H card with no ladder in a card host", () => {
    const html = renderToStaticMarkup(createElement(ProjectWidget, one(samples.projectReal)));
    expect(html).toContain("step 6 of 11 in flight");
    expect(html).toContain("5 done · 2 running · 8 next");
    expect(html).toContain("running");
    expect(html).not.toContain("<button");
  });

  it("keeps the ladder and card lists under the card in the console", () => {
    const html = renderToStaticMarkup(createElement(ProjectWidget, { ...one(samples.projectReal), onBack: () => {}, onOpenCard: () => {} }));
    expect(html).toContain("step 6 of 11 in flight");
    expect(html).toContain("1 to 5 done");
    expect(html).toContain("Needs you");
  });

  it("says a project with no steps has none", () => {
    expect(renderToStaticMarkup(createElement(ProjectWidget, one(samples.projectEmpty)))).toContain("no steps yet");
  });
});
