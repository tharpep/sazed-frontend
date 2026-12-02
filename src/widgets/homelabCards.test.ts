import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";

import { createElement, type ComponentType } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import * as s from "@/mock/homelabSamples";

import { getWidget } from "./catalog";
import { meterTone } from "./card/marks";
import { gb, size, span } from "./card/units";
import { homelabAnswer } from "./HomelabWidget";
import { containerRows, mediaParts, poolOrder } from "./StorageWidget";
import { jobsAnswer } from "./JobsWidget";

const GIB = 1024 ** 3;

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

  it("prints no negative free space", () => {
    const html = draw("StorageWidget", { ...s.liveStorage, media: { ...s.liveStorage.media, free_bytes: -2 * GIB } });
    expect(html).toContain(">0 GB free for media");
    expect(html).not.toContain("-0 GB");
    expect(html).not.toContain("-2 GB");
  });

  it("reads one line when nothing is reported", () => {
    expect(draw("StorageWidget", s.storageEmpty)).toContain("No storage reported");
  });

  it("cuts pools past three with a more line, the fullest kept", () => {
    expect(draw("StorageWidget", s.storageOversized)).toContain("+9 more pools");
    expect(poolOrder(s.storageOversized.pools, "pool-11").slice(0, 3).map((p) => p.name)).toEqual(["pool-11", "pool-10", "pool-9"]);
  });

  it("shows a small container near its disk limit before the largest ones", () => {
    const tiny = { vmid: 999, name: "tiny", status: "running", used_bytes: 0.98 * GIB, total_bytes: GIB };
    const rows = containerRows([...s.liveStorage.containers.filter((c) => c.status === "running"), tiny]);
    expect(rows.map((c) => c.name)).toEqual(["tiny", "media", "chat-service"]);
  });

  it("counts running containers that sent no disk use", () => {
    const containers = [...s.liveStorage.containers, { vmid: 998, name: "blank", status: "running" }];
    expect(draw("StorageWidget", { ...s.liveStorage, containers })).toContain("+9 more running · 1 without disk data · 2 stopped");
  });

  it("splits the media pool into the rest, library, imported and stuck downloads", () => {
    const pool = s.liveStorage.pools[0];
    const parts = mediaParts(pool, s.liveStorage.media)!;
    const t = pool.total_bytes;
    expect(parts.map((p) => p.tone)).toEqual(["mut", "info", "ok", "warn"]);
    expect(parts[1].share).toBeCloseTo(5236452343 / t);
    expect(parts[2].share).toBeCloseTo((8383573244 - 2474389136) / t);
    expect(parts[3].share).toBeCloseTo(2474389136 / t);
    expect(parts.reduce((a, p) => a + p.share, 0)).toBeCloseTo(pool.used_bytes / t);
  });

  it("draws a plain meter for a media pool with no size", () => {
    expect(mediaParts({ ...s.liveStorage.pools[0], total_bytes: 0 }, s.liveStorage.media)).toBeNull();
    expect(draw("StorageWidget", { ...s.liveStorage, pools: [{ ...s.liveStorage.pools[0], total_bytes: 0 }] })).not.toContain("NaN");
  });
});

describe("ContainerWidget", () => {
  it("prints big sizes in grouped GB and TB", () => {
    const html = draw("ContainerWidget", s.containerOversized);
    expect(html).toContain("98% · 95.7 TB");
    expect(html).toContain("128 cores · 1,000.0 GB · 64.0 GB swap");
  });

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

  it("cuts groups past three and down rows past two", () => {
    const html = draw("HomelabWidget", s.homelabOversized);
    expect(html).toContain("+5 more groups");
    expect(html).toContain("+11 more down");
    expect(html).toContain('title="Service 3: down"');
  });

  it("cuts a long group's squares with its problems first and a +N count", () => {
    const services = Array.from({ length: 25 }, (_, i) => ({ id: `s${i}`, name: `S${i}`, group: "apps", up: i !== 24 }));
    const html = draw("HomelabWidget", { summary: { up: 24, down: 1, unknown: 0 }, services });
    expect(html).toContain('title="S24: down"');
    expect(html).not.toContain('title="S19: up"');
    expect(html).toContain(">+5<");
  });

  it("links a down row only to its own service", () => {
    const seerr = { ...s.liveServices.services.find((x) => x.id === "jellyseerr")!, up: false };
    const other = { ...seerr, open_url: "https://sazed.tail77c590.ts.net/?open=service:radarr" };
    expect(draw("HomelabWidget", { ...s.homelabDown, services: [other] })).not.toContain("<a");
    const plain = { ...seerr, open_url: "http://sazed.tail77c590.ts.net/?open=service:jellyseerr" };
    expect(draw("HomelabWidget", { ...s.homelabDown, services: [plain] })).not.toContain("<a");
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

describe("card units and thresholds", () => {
  it("colour a meter ok under 75%, warn under 90%, else err", () => {
    expect([0, 0.74, 0.75, 0.89, 0.9, 1].map(meterTone)).toEqual(["ok", "ok", "warn", "warn", "err", "err"]);
  });

  it("print sizes and spans in their largest unit", () => {
    expect([gb(0.4 * GIB), gb(46 * GIB), gb(3960 * GIB)]).toEqual(["0.4", "46", "3,960"]);
    expect([size(339 * 1024 ** 2), size(7.2 * GIB), size(98000 * GIB)]).toEqual(["339 MB", "7.2 GB", "95.7 TB"]);
    expect([span(59), span(14 * 60), span(8 * 3600), span(110.5 * 86400)]).toEqual(["<1 min", "14 min", "8 h", "110 d"]);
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

  // Copied from api-gateway registry/services.yaml on origin/main (2026-12-01). The homelab-only
  // registry's services must never be named in this public repo, so they are not listed anywhere.
  const PUBLIC_SERVICE_IDS = [
    "proxmox", "postgres", "netguard", "claude-code", "sazed-console", "sazed", "api-gateway", "knowledge-base",
    "sazed-worker", "vault", "jellyfin", "jellyseerr", "radarr", "sonarr", "prowlarr", "qbittorrent",
    "flaresolverr", "kavita", "suwayomi", "carousel-studio",
  ];

  it("name only services from the gateway's public registry", () => {
    const services = JSON.parse(readFileSync(path.join(dir, "homelab_services.json"), "utf8")).services as { id: string }[];
    for (const { id } of services) {
      expect(
        PUBLIC_SERVICE_IDS.includes(id),
        `${id}: a recapture pulled in a service that is not in the public registry; remove it or add it to the public registry first`
      ).toBe(true);
    }
  });

  it("hold no private service, job preview, prompt or service note, so a recapture cannot publish them", () => {
    const files = readdirSync(dir).filter((f) => f.endsWith(".json"));
    expect(files.length).toBeGreaterThan(0);
    for (const file of files) {
      for (const [key, value] of entries(JSON.parse(readFileSync(path.join(dir, file), "utf8")))) {
        expect(key === "private" && value === true, `${file}: private service`).toBe(false);
        expect(
          ["preview", "prompt", "result", "question"].includes(key),
          `${file}: ${key}. After a recapture, drop previews and rewrite job titles by hand; no test can check titles`
        ).toBe(false);
        expect(key === "notes" && value != null, `${file}: notes`).toBe(false);
      }
    }
  });
});
