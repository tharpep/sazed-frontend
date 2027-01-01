import { describe, expect, it } from "vitest";

import type {
  ArchMap,
  MapContainer,
  MapEdge,
  MapNode,
  Service,
  ServiceDetail,
  ServicesResponse,
  StorageResponse,
} from "@/api/homelab";

import { statusLine } from "../format";
import {
  boxOf,
  buildMachine,
  confirmWords,
  dependents,
  headline,
  hitWords,
  isBack,
  itemsOf,
  momentsOf,
  noPowerWords,
  powerOf,
  settledMoments,
  stateWords,
  type Bit,
  type Machine,
  type MachineData,
  type Moves,
} from "./model";

const at = (hour: number, minute: number, second = 0) => new Date(2026, 11, 10, hour, minute, second).getTime();
const iso = (ms: number) => new Date(ms).toISOString();
const NOW = at(9, 0);

const live = (up: boolean, checkedAt = NOW, passed = up): Service["live"] => ({
  up,
  detail: null,
  latency_ms: 5,
  checked_at: iso(checkedAt),
  checked_ok: passed,
  container_status: "running",
});

const state = (over: Partial<NonNullable<Service["state"]>> = {}): Service["state"] => ({
  since: null,
  maintenance_until: null,
  in_maintenance: false,
  muted: false,
  notes: null,
  ...over,
});

function service(id: string, container: number | null, over: Partial<Service> = {}): Service {
  return {
    id,
    name: id.charAt(0).toUpperCase() + id.slice(1),
    group: "apps",
    container,
    lifecycle: "active",
    description: "",
    open_url: null,
    icon: null,
    depends_on: [],
    repo: null,
    private: false,
    live: live(true),
    state: state(),
    ...over,
  };
}

const down = (since: number | null = null): Partial<Service> => ({
  live: live(false),
  state: state({ since: since === null ? null : iso(since) }),
});

const container = (vmid: number, name: string, over: Partial<MapContainer> = {}): MapContainer => ({
  vmid,
  name,
  status: "running",
  cpu_percent: 3,
  mem_used_bytes: 1,
  mem_total_bytes: 10,
  disk_used_bytes: 1,
  disk_total_bytes: 10,
  uptime_seconds: 86_400,
  ...over,
});

const node = (id: string, services: Service[], over: Partial<MapNode> = {}): MapNode => ({
  id,
  label: id,
  sub: null,
  kind: "homelab",
  col: 0,
  row: 0,
  status: null,
  services: services.map((s) => ({
    id: s.id,
    name: s.name,
    up: s.live?.up ?? null,
    detail: null,
    since: null,
    in_maintenance: false,
    muted: false,
    container: s.container,
    private: s.private,
  })),
  containers: [],
  placed: true,
  ...over,
});

const edge = (from: string, to: string, over: Partial<MapEdge> = {}): MapEdge => ({
  from,
  to,
  signals: [],
  quiet: false,
  route: null,
  ...over,
});

const stored = (vmid: number, name: string, status = "running"): StorageResponse["containers"][number] => ({
  vmid,
  name,
  status,
  used_bytes: 1,
  total_bytes: 10,
});

interface Given {
  services: Service[];
  containers?: MapContainer[];
  nodes?: MapNode[];
  edges?: MapEdge[];
  disks?: StorageResponse["containers"];
}

function data({ services, containers = [], nodes = [], edges = [], disks = [] }: Given): MachineData {
  const answer: ServicesResponse = {
    poller_running: true,
    last_cycle_at: iso(NOW),
    state_available: true,
    summary: { up: 0, down: 0, unknown: 0 },
    services,
  };
  const map: ArchMap = {
    layout: { columns: [], row_height: 1, top: 0 },
    nodes: [...nodes, node("containers", [], { containers })],
    edges,
    generated_at: iso(NOW),
  };
  const storage: StorageResponse = {
    pools: [],
    media: { vmid: 999, mount: "/m", volume: null, pool: null, free_bytes: null, series: null, movies: null, downloads: null },
    containers: disks,
    errors: [],
  };
  return { services: answer, map, host: null, storage };
}

const build = (given: Given, moves: Moves = {}, revealed = false) => buildMachine(data(given), revealed, moves, NOW);

const said = (bits: Bit[]) => bits.map((b) => (typeof b === "string" ? b : "more" in b ? b.as : b.text)).join("");
const title = (m: Machine) => said(headline(m, NOW));
const box = (m: Machine, id: string) => boxOf(m, { kind: "service", id })!;
const hitService = (m: Machine, id: string) => said(hitWords(m, { kind: "service", id }));

describe("a private service that is not revealed", () => {
  const ALONE = service("zzalone", 200, { private: true, depends_on: ["alpha"], ...down(at(8, 0)) });
  const SHARING = service("zzsharing", 202, { private: true, depends_on: ["alpha"], ...down() });
  const STOPPED = service("zzstopped", 203, { private: true });
  const ALPHA = service("alpha", 201);
  const BETA = service("beta", 202);
  const given: Given = {
    services: [ALONE, SHARING, STOPPED, ALPHA, BETA],
    containers: [container(200, "zzalone-ct"), container(201, "alpha-ct"), container(202, "shared-ct")],
    nodes: [node("a", [ALONE, SHARING, STOPPED]), node("b", [ALPHA, BETA])],
    edges: [edge("a", "b")],
    disks: [stored(200, "zzalone-ct"), stored(201, "alpha-ct"), stored(202, "shared-ct"), stored(203, "zzstopped-ct", "stopped")],
  };

  const everythingSaid = (m: Machine) =>
    JSON.stringify([
      m,
      headline(m, NOW),
      m.boxes.map((b) => [hitWords(m, { kind: "box", id: b.key }), confirmWords(m, b)]),
      itemsOf(m).map((s) => hitWords(m, { kind: "service", id: s.id })),
    ]);

  it("leaves no box, including no new-container box, and no switched-off name", () => {
    const m = build(given);
    expect(m.boxes.map((b) => b.name)).toEqual(["Alpha", "Beta"]);
    expect(m.switchedOff).toEqual([]);
  });

  it("is not named or counted in any words about the machine", () => {
    const m = build(given);
    expect(everythingSaid(m)).not.toMatch(/zz/i);
    expect(title(m)).toBe("Everything is up.");
    expect(hitService(m, "alpha")).toBe("Nothing else shown here needs it.");
  });

  it("gets the same restart question whether or not it shares the container", () => {
    const m = build(given);
    const asks = (id: string, name: string) =>
      expect(confirmWords(m, box(m, id))).toEqual([
        `${name} stops for about 10 to 30 seconds, with anything else in its container.`,
        "Nothing else shown here needs it.",
      ]);
    asks("alpha", "Alpha");
    asks("beta", "Beta");
  });

  it("shows up once revealed", () => {
    const m = build(given, {}, true);
    expect(itemsOf(m).map((s) => s.id).sort()).toEqual(["alpha", "beta", "zzalone", "zzsharing", "zzstopped"]);
    expect(title(m)).toContain("down");
  });
});

describe("what depends on what", () => {
  const needing = (id: string, vmid: number, ...needs: string[]) => service(id, vmid, { depends_on: needs });
  const ids = (m: Machine, from: string) =>
    dependents(itemsOf(m), [from])
      .map((s) => s.id)
      .sort();

  it("follows dependents through several steps", () => {
    const m = build({
      services: [needing("alpha", 200), needing("beta", 201, "alpha"), needing("gamma", 202, "beta"), needing("delta", 203, "gamma")],
    });
    expect(ids(m, "alpha")).toEqual(["beta", "delta", "gamma"]);
    expect(ids(m, "gamma")).toEqual(["delta"]);
  });

  it("ends when depends_on goes round in a loop", () => {
    const m = build({
      services: [needing("alpha", 200, "gamma"), needing("beta", 201, "alpha"), needing("gamma", 202, "beta")],
    });
    expect(ids(m, "alpha")).toEqual(["beta", "gamma"]);
  });

  it("ends on a loop that does not pass through the starting service", () => {
    const m = build({
      services: [needing("alpha", 200), needing("beta", 201, "alpha", "gamma"), needing("gamma", 202, "beta")],
    });
    expect(ids(m, "alpha")).toEqual(["beta", "gamma"]);
  });
});

describe("sharing a container versus only needing it", () => {
  const given: Given = {
    services: [service("alpha", 200), service("beta", 200), service("gamma", 201, { depends_on: ["alpha"] })],
    containers: [container(200, "tools"), container(201, "other")],
  };

  it("says everything in the box stops, and that outsiders only lose part", () => {
    const m = build(given);
    expect(said(hitWords(m, { kind: "box", id: "200" }))).toBe(
      "If this stops, everything in it stops, and Gamma loses part of what it does."
    );
  });

  it("says restarting one service restarts the whole container", () => {
    const m = build(given);
    expect(hitService(m, "alpha")).toBe("If this stops, Gamma loses part of what it does. Restarting it restarts everything in Tools.");
    expect(hitService(m, "beta")).toBe("Nothing else shown here needs it. Restarting it restarts everything in Tools.");
    expect(hitService(m, "gamma")).toBe("Nothing else shown here needs it.");
  });

  it("confirms a restart with what stops and, apart from that, what misses it", () => {
    const m = build(given);
    expect(confirmWords(m, box(m, "alpha"))).toEqual([
      "Alpha and Beta stop for about 10 to 30 seconds, with anything else in their container.",
      "Meanwhile Gamma loses part of what it does.",
    ]);
  });

  it.each([
    ["sazed-console", "This page stops answering until it is back."],
    ["api-gateway", "This page can't refresh until it is back."],
  ])("warns what restarting %s does to this page", (id, warning) => {
    const m = build({ services: [service(id, 300)] });
    expect(confirmWords(m, box(m, id))).toContain(warning);
  });
});

describe("the headline", () => {
  const calm = service("omega", 299);

  it("says everything is up", () => {
    expect(title(build({ services: [service("alpha", 200), calm] }))).toBe("Everything is up.");
  });

  it("names the one thing down and since when", () => {
    const m = build({ services: [service("alpha", 200, down(at(8, 15))), calm] });
    expect(title(m)).toBe("Alpha is down since 08:15. Everything else is up.");
  });

  it("says how many apps miss what is down, without claiming the rest is up", () => {
    const m = build({ services: [service("alpha", 200, down(at(8, 15))), service("beta", 201, { depends_on: ["alpha"] }), calm] });
    expect(title(m)).toBe("Alpha is down since 08:15, and 1 app is missing it.");
  });

  it("names three and counts the rest when more than three are down", () => {
    const names = ["alpha", "beta", "gamma", "delta", "epsilon"];
    const m = build({ services: [...names.map((n, i) => service(n, 200 + i, down())), calm] });
    expect(title(m)).toBe("Alpha, Beta, Gamma and 2 more are down. Everything else is up.");
  });

  it("asks for a look at a single small thing", () => {
    const m = build({ services: [service("alpha", 200, { state: state({ in_maintenance: true }) }), calm] });
    expect(title(m)).toBe("Alpha needs a look.");
  });

  it("counts small things when there are only those", () => {
    const m = build({
      services: [service("alpha", 200, { state: state({ in_maintenance: true }) }), service("beta", 201), calm],
      containers: [container(201, "beta-ct", { disk_used_bytes: 9, disk_total_bytes: 10 })],
    });
    expect(title(m)).toBe("2 things to check.");
  });

  it("says a restart is under way", () => {
    const m = build({ services: [service("alpha", 200), calm] }, { 200: { askedAt: NOW, power: "restart" } });
    expect(title(m)).toBe("Alpha is restarting. Everything else is up.");
  });

  it("says what misses the thing being restarted", () => {
    const m = build(
      { services: [service("alpha", 200), service("beta", 201, { depends_on: ["alpha"] }), calm] },
      { 200: { askedAt: NOW, power: "restart" } }
    );
    expect(title(m)).toBe("Alpha is restarting, and 1 app is missing it.");
  });
});

describe("what isn't known to be fine", () => {
  const ALPHA = service("alpha", 200);

  it.each([
    ["the last check is old", { last_cycle_at: iso(NOW - 12 * 60_000) }],
    ["checks aren't running", { poller_running: false }],
    ["nothing was checked yet", { last_cycle_at: null }],
  ])("is not called up when %s", (_, over) => {
    const given = data({ services: [ALPHA] });
    const m = buildMachine({ ...given, services: { ...given.services, ...over } }, false, {}, NOW);
    expect(title(m)).toBe("Everything was up at the last check.");
  });

  it("says so in the panel too", () => {
    const m = { ...build({ services: [ALPHA, service("beta", 201), service("gamma", 201)] }), stale: true };
    expect(stateWords(m, { kind: "service", id: "alpha" }, NOW).text).toBe("Was up at the last check");
    expect(stateWords(m, { kind: "box", id: "201" }, NOW).text).toBe("All 2 were up at the last check");
  });

  it("says so of Proxmox, whose figures stay on the page after a failed refresh", () => {
    const given = data({ services: [service("proxmox", null), ALPHA] });
    const host: MachineData["host"] = { cpu_percent: 1, mem_used_bytes: 1, mem_total_bytes: 2, rootfs_used_bytes: 1, rootfs_total_bytes: 2, uptime_seconds: 3 * 86_400, storage: [] };
    const words = (figures: MachineData["host"], missed: boolean) =>
      stateWords(buildMachine({ ...given, host: figures }, false, {}, NOW, {}, missed), { kind: "machine" }, NOW).text;
    expect(words(host, false)).toBe("Up for 3 days");
    expect(words(host, true)).toBe("Was up at the last check");
    expect(words(null, true)).toBe("Was up at the last check");
  });

  it("still says how long Proxmox has been up when only the checks have stopped", () => {
    const given = data({ services: [service("proxmox", null), ALPHA] });
    const host: MachineData["host"] = { cpu_percent: 1, mem_used_bytes: 1, mem_total_bytes: 2, rootfs_used_bytes: 1, rootfs_total_bytes: 2, uptime_seconds: 3 * 86_400, storage: [] };
    const stopped = { ...given.services, poller_running: false };
    const words = (figures: MachineData["host"]) => stateWords(buildMachine({ ...given, services: stopped, host: figures }, false, {}, NOW), { kind: "machine" }, NOW).text;
    expect(words(host)).toBe("Up for 3 days");
    expect(words(null)).toBe("Was up at the last check");
  });

  it("says so of a container with no service", () => {
    const given = data({ services: [ALPHA], disks: [stored(201, "spare")] });
    const words = (missed: boolean) => stateWords(buildMachine(given, false, {}, NOW, {}, missed), { kind: "box", id: "201" }, NOW).text;
    expect(words(false)).toBe("Running");
    expect(words(true)).toBe("Was running at the last check");
  });

  it("says so in the list", () => {
    const up = service("alpha", 200, { state: state({ since: iso(NOW - 3 * 3_600_000) }) });
    expect(statusLine(up, NOW, false)).toBe("Up 3h");
    expect(statusLine(up, NOW, true)).toBe("Was up at the last check");
    expect(statusLine(service("alpha", 200, down(NOW - 3 * 3_600_000)), NOW, true)).toBe("Down 3h");
  });

  it("counts a service in a stopped container as down before its own check says so", () => {
    const m = build({
      services: [service("alpha", 200, { state: state({ since: iso(at(1, 0)) }) }), service("beta", 201, { depends_on: ["alpha"] })],
      containers: [container(200, "a", { status: "stopped", uptime_seconds: 0 })],
    });
    expect(title(m)).toBe("Alpha is down, and 1 app is missing it.");
    expect(box(m, "alpha").line?.text).toBe("Stopped, 1 other misses it");
  });

  it("doesn't call Proxmox up when neither its figures nor its check came", () => {
    const words = (over: Partial<Service>) => stateWords(build({ services: [service("proxmox", null, over), ALPHA] }), { kind: "machine" }, NOW).text;
    expect(words({ live: null })).toBe("Not checked");
    expect(words({ state: state({ in_maintenance: true }) })).toBe("In maintenance");
    expect(words({})).toBe("Up");
  });

  it("says an outside service is set up, not that it answers", () => {
    const words = (status: "up" | "down") =>
      stateWords(
        build({ services: [ALPHA], nodes: [node("mail", [], { kind: "external", status })] }),
        { kind: "side", id: "mail" },
        NOW
      ).text;
    expect(words("up")).toBe("Set up");
    expect(words("down")).toBe("Not set up");
  });

  it("never says up for longer than the container has run", () => {
    const m = build({
      services: [service("alpha", 200, { state: state({ since: iso(NOW - 3 * 86_400_000) }) })],
      containers: [container(200, "a", { uptime_seconds: 120 })],
    });
    expect(stateWords(m, { kind: "service", id: "alpha" }, NOW).text).toBe("Up for 2 minutes");
  });
});

describe("the power button", () => {
  const m = build({
    services: [service("alpha", 108), service("beta", 201), service("gamma", 202)],
    containers: [container(108, "a"), container(201, "b", { status: "stopped", uptime_seconds: 0 }), container(202, "c")],
    disks: [stored(203, "spare")],
  });

  it.each([
    ["gives none for container 108", "108", null],
    ["offers start for a stopped container", "201", "start"],
    ["offers restart for a running one", "202", "restart"],
    ["gives none for a container with no listed service", "203", null],
  ] as const)("%s", (_, key, power) => {
    expect(powerOf(boxOf(m, { kind: "box", id: key })!)).toBe(power);
  });

  it("says why for container 108, in the map and the list", () => {
    expect(noPowerWords(108)).toBe("It can't be restarted from here.");
    expect(noPowerWords(202)).toBeNull();
    expect(noPowerWords(null)).toBeNull();
  });
});

describe("whether a restarted container is back", () => {
  const ASKED = at(8, 59);
  const BOOTED = NOW - 30_000;
  const answers = (uptime: number, alpha: Service["live"], beta: Service["live"], over: Partial<MapContainer> = {}, betaOver: Partial<Service> = {}) =>
    data({
      services: [
        service("alpha", 200, { live: alpha }),
        service("beta", 200, { live: beta, ...betaOver }),
        service("gamma", 201, { live: live(true, ASKED - 60_000) }),
      ],
      containers: [container(200, "tools", { uptime_seconds: uptime, ...over })],
    });
  const back = (given: MachineData, revealed = false) => isBack(given, 200, ASKED, NOW, revealed);
  const passed = live(true, NOW);

  it("is not while the old uptime still shows", () => {
    expect(back(answers(86_400, passed, passed))).toBe(false);
  });

  it("is not until every service in it was checked after the boot", () => {
    const before = live(true, BOOTED - 5_000);
    expect(back(answers(30, before, before))).toBe(false);
    expect(back(answers(30, passed, before))).toBe(false);
  });

  it("is not on a check that may have begun before the boot", () => {
    expect(back(answers(30, passed, live(true, BOOTED + 5_000)))).toBe(false);
  });

  it("is not while the last check failed, though the service still counts as up", () => {
    expect(back(answers(30, passed, live(true, NOW, false)))).toBe(false);
  });

  it("is once every service in it passed a check after the boot", () => {
    expect(back(answers(30, passed, passed))).toBe(true);
  });

  it("is not while the container is not running", () => {
    expect(back(answers(30, passed, passed, { status: "stopped" }))).toBe(false);
  });

  it("doesn't wait for a service nobody checks", () => {
    expect(back(answers(30, passed, null))).toBe(true);
    expect(back(answers(30, passed, live(false), {}, { lifecycle: "planned" }))).toBe(true);
  });

  it("goes by the container's own answer when the map leaves it out", () => {
    const given = (...unmapped: MapContainer[]): MachineData => ({
      ...data({ services: [service("alpha", 200, { live: passed })], containers: [container(201, "other")] }),
      unmapped,
    });
    expect(back(given(container(200, "tools")))).toBe(false);
    expect(back(given(container(200, "tools", { uptime_seconds: 30 })))).toBe(true);
    expect(back(given())).toBe(false);
  });

  it("names who it still waits for, and never a private service that is hidden", () => {
    const late = { 200: { text: null, short: "Not back yet", askedAt: ASKED } };
    const said = (given: MachineData, revealed: boolean) =>
      buildMachine(given, revealed, {}, NOW, late).boxes.find((b) => b.vmid === 200)?.problem?.text ?? null;
    const hidden = answers(30, passed, live(false), {}, { private: true });
    expect(said(hidden, true)).toBe("It restarted, but Beta hasn't passed a check yet.");
    expect(said(hidden, false)).toBeNull();
    expect(said(answers(30, live(false), live(false), {}, { private: true }), false)).toBe("It restarted, but Alpha hasn't passed a check yet.");
  });

  it("waits for a private service only once it is revealed", () => {
    const given = answers(30, passed, live(false), {}, { private: true });
    expect(back(given)).toBe(true);
    expect(back(given, true)).toBe(false);
  });
});

describe("lines between boxes", () => {
  const ALPHA = service("alpha", 200, { depends_on: ["gamma"] });
  const BETA = service("beta", 200, { depends_on: ["gamma"] });
  const GAMMA = service("gamma", 201);
  const DELTA = service("delta", 202);
  const drawn = (m: Machine) => m.links.map((l) => `${l.from} > ${l.to}${l.broken ? " broken" : ""}`).sort();

  it("leaves out an edge that is only for watching", () => {
    const m = build({
      services: [ALPHA, BETA, GAMMA, DELTA],
      nodes: [node("a", [ALPHA]), node("c", [GAMMA]), node("d", [DELTA])],
      edges: [edge("a", "c"), edge("a", "d", { watch: true })],
    });
    expect(drawn(m)).toEqual(["box:200 > box:201"]);
  });

  it("draws one line for several services in one box", () => {
    const m = build({
      services: [ALPHA, BETA, GAMMA],
      nodes: [node("a", [ALPHA]), node("b", [BETA]), node("c", [GAMMA])],
      edges: [edge("a", "c"), edge("b", "c")],
    });
    expect(drawn(m)).toEqual(["box:200 > box:201"]);
  });

  it("breaks the line to a service that is down and leaves the others whole", () => {
    const gone = { ...GAMMA, ...down() };
    const m = build({
      services: [ALPHA, BETA, gone, DELTA],
      nodes: [node("a", [ALPHA]), node("c", [gone]), node("d", [DELTA])],
      edges: [edge("a", "c"), edge("a", "d")],
    });
    expect(drawn(m)).toEqual(["box:200 > box:201 broken", "box:200 > box:202"]);
  });

  it("breaks the line to an outside service that is down", () => {
    const m = build({
      services: [ALPHA, GAMMA],
      nodes: [node("a", [ALPHA]), node("mail", [], { kind: "external", status: "down" })],
      edges: [edge("a", "mail")],
    });
    expect(drawn(m)).toEqual(["box:200 > side:mail broken"]);
  });
});

describe("containers with no service", () => {
  const m = build({
    services: [service("alpha", 200)],
    disks: [stored(200, "alpha-ct"), stored(201, "spare"), stored(202, "parked", "stopped")],
  });

  it("gives a running one a box of its own", () => {
    const spare = m.boxes.find((b) => b.vmid === 201)!;
    expect(spare).toMatchObject({ name: "Spare", services: [], listed: false });
    expect(spare.line?.text).toBe("New, not set up here");
  });

  it("lists a switched-off one instead of drawing it", () => {
    expect(m.switchedOff).toEqual(["parked"]);
    expect(m.boxes.map((b) => b.vmid).sort()).toEqual([200, 201]);
  });
});

describe("what happened", () => {
  const ASKED = at(8, 30);
  const detail: ServiceDetail = {
    ...service("alpha", 200),
    events: [
      { at: iso(at(8, 0)), up: false, detail: null, in_maintenance: false },
      { at: iso(at(8, 5)), up: true, detail: null, in_maintenance: false },
    ],
  };
  const task = (type: string, when: number) => ({ type, user: "u", status: "OK", start_time: when / 1000, end_time: null });
  const moments = momentsOf([detail], [task("vzstart", at(7, 0)), task("vzreboot", ASKED + 1_000)], "");
  const texts = (list: typeof moments) => list.map((m) => m.text);

  it("puts the newest first, mixing outages and restarts", () => {
    expect(texts(moments)).toEqual(["Restarted", "Came back", "Went down", "Started"]);
  });

  it("does not list a restart that is still under way, and keeps earlier ones", () => {
    expect(texts(settledMoments(moments, { askedAt: ASKED, power: "restart" }))).toEqual(["Came back", "Went down", "Started"]);
  });

  it("lists the restart once it is over", () => {
    expect(texts(settledMoments(moments, null))).toEqual(["Restarted", "Came back", "Went down", "Started"]);
  });
});
