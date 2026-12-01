import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";

import { createElement, type ComponentType } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import * as s from "@/mock/homelabSamples";

import { getWidget } from "./catalog";
import { homelabAnswer } from "./HomelabWidget";
import { jobsAnswer } from "./JobsWidget";

const SAMPLES: Record<string, object[]> = {
  StorageWidget: [s.liveStorage, s.storageReal, s.storageEmpty, s.storageLong, s.storageOversized],
  ContainerWidget: [s.liveContainer, s.containerReal, s.containerStopped, s.containerEmpty, s.containerLong, s.containerOversized],
  HomelabWidget: [s.liveServices, s.homelabReal, s.homelabDown, s.homelabEmpty, s.homelabLong, s.homelabOversized],
  JobsWidget: [s.liveJobs, s.jobsReal, s.jobsEmpty, s.jobsLong, s.jobsOversized],
};

function draw(name: string, props: object): string {
  const def = getWidget(name)!;
  const parsed = def.props.parse(props);
  return renderToStaticMarkup(createElement(def.component as ComponentType<object>, parsed as object));
}

describe("homelab and jobs card props", () => {
  it("parse today's live gateway output and every fixture", () => {
    for (const [name, list] of Object.entries(SAMPLES)) {
      for (const props of list) expect(getWidget(name)!.props.safeParse(props).success, name).toBe(true);
    }
  });

  it("parse Sazed's console homelab_status rows, which carry no group", () => {
    const props = { summary: { up: 1, down: 1, unknown: 0 }, services: [{ id: "a", name: "A", up: true }, { id: "b", name: "B", up: false, in_maintenance: false }] };
    const html = draw("HomelabWidget", props);
    expect(html).toContain("B is down");
    expect(html).toContain("other");
  });
});

describe("StorageWidget", () => {
  it("answers with free media space and the media pool's fill", () => {
    const html = draw("StorageWidget", s.liveStorage);
    expect(html).toContain("36 GB free for media");
    expect(html).toContain("pool 75% full");
    expect(html).toContain("4 not imported");
    expect(html).toContain("+9 more running · 2 stopped");
  });

  it("reads one line when nothing is reported", () => {
    expect(draw("StorageWidget", s.storageEmpty)).toContain("No storage reported");
  });

  it("cuts pools past three with a more line", () => {
    expect(draw("StorageWidget", s.storageOversized)).toContain("+9 more pools");
  });
});

describe("ContainerWidget", () => {
  it("says healthy with uptime and draws no sparkline", () => {
    const html = draw("ContainerWidget", s.liveContainer);
    expect(html).toContain("sazed is healthy");
    expect(html).toContain("up 110 d");
    expect(html).toContain("1 core · 768 MB · 512 MB swap · starts on boot");
    expect(html).not.toContain("<svg");
  });

  it("names a stopped container and draws no meters", () => {
    const html = draw("ContainerWidget", s.containerStopped);
    expect(html).toContain("automations is stopped");
    expect(html).not.toContain(">CPU<");
  });
});

describe("HomelabWidget", () => {
  it("answers the live payload as all up with the planned count", () => {
    expect(homelabAnswer(s.liveServices)).toEqual({ text: "All 19 services up", tail: "1 planned", tone: null });
  });

  it("spells out a down service with a console link and no restart button", () => {
    expect(homelabAnswer(s.homelabDown).text).toBe("Seerr is down");
    const html = draw("HomelabWidget", s.homelabDown);
    expect(html).toContain('href="https://sazed.tail77c590.ts.net/?open=service:jellyseerr"');
    expect(html).toContain("HTTP 502 · CT 100 · down 14 min");
    expect(html).not.toMatch(/restart/i);
    expect(html).not.toContain("<button");
  });

  it("draws no link until the gateway sends one, and none that fails the service rule", () => {
    const seerr = { ...s.liveServices.services.find((x) => x.id === "jellyseerr")!, up: false };
    expect(draw("HomelabWidget", { ...s.homelabDown, services: [seerr] })).not.toContain("<a");
    const bad = { ...seerr, open_url: "https://sazed.tail77c590.ts.net/?open=job:1" };
    expect(draw("HomelabWidget", { ...s.homelabDown, services: [bad] })).not.toContain("<a");
  });

  it("cuts groups past four and down rows past two", () => {
    const html = draw("HomelabWidget", s.homelabOversized);
    expect(html).toContain("+5 more groups");
    expect(html).toContain("more down");
  });
});

describe("JobsWidget", () => {
  it("leads with failures on the live list", () => {
    const answer = jobsAnswer(s.jobsReal.jobs);
    expect(answer.text).toBe("3 failed");
    expect(answer.tail).toBe("7 succeeded · latest 8 h ago");
  });

  it("shows the newest five and a more line", () => {
    const html = draw("JobsWidget", s.jobsOversized);
    expect(html.match(/role="img"/g)).toHaveLength(5);
    expect(html).toContain("+55 more");
  });

  it("reads No jobs yet when empty", () => {
    expect(draw("JobsWidget", s.jobsEmpty)).toContain("No jobs yet");
  });
});

describe("captured gateway samples", () => {
  const dir = path.resolve(__dirname, "../mock/gateway");

  /** Every key and value in a JSON tree, as [key, value] pairs. */
  function* entries(node: unknown): Generator<[string, unknown]> {
    if (Array.isArray(node)) for (const item of node) yield* entries(item);
    else if (node && typeof node === "object") {
      for (const [key, value] of Object.entries(node)) {
        yield [key, value];
        yield* entries(value);
      }
    }
  }

  it("hold no private service, job preview, prompt or service note, so a recapture cannot publish them", () => {
    const files = readdirSync(dir).filter((f) => f.endsWith(".json"));
    expect(files.length).toBeGreaterThan(0);
    for (const file of files) {
      for (const [key, value] of entries(JSON.parse(readFileSync(path.join(dir, file), "utf8")))) {
        expect(key === "private" && value === true, `${file}: private service`).toBe(false);
        expect(["preview", "prompt", "result", "question"].includes(key), `${file}: ${key}`).toBe(false);
        expect(key === "notes" && value != null, `${file}: notes`).toBe(false);
      }
    }
  });
});
