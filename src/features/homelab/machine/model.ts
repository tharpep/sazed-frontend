import type {
  ArchMap,
  HostStatus,
  LifecycleTask,
  MapContainer,
  Service,
  ServiceDetail,
  ServicesResponse,
  StorageResponse,
} from "@/api/homelab";
import { ago } from "@/features/automations/format";
import { count, listed } from "@/features/projects/map/words";

import { checksAreOld, statusOf, visibleServices } from "../format";

const HOST_ID = "proxmox";
const CONSOLE_ID = "sazed-console";
const GATEWAY_ID = "api-gateway";
const NO_RESTART = [108];
export const NEARLY_FULL = 0.85;

export type Power = "restart" | "start";
export const MOVE_WORD: Record<Power, string> = { restart: "Restarting", start: "Starting" };

export interface Move {
  askedAt: number;
  power: Power;
}

export type Moves = Record<number, Move>;

export interface Problem {
  text: string | null;
  short: string;
  askedAt: number | null;
}

export type Problems = Record<number, Problem>;

export type Cell = readonly [column: 1 | 2 | 3 | 4, row: 1 | 2 | 3 | 4, wide?: 2 | 4];

const PLACES: { vmid: number; cell: Cell; name?: string }[] = [
  { vmid: 106, cell: [1, 1, 2], name: "Sazed" },
  { vmid: 110, cell: [4, 1] },
  { vmid: 104, cell: [4, 2] },
  { vmid: 105, cell: [3, 3] },
  { vmid: 103, cell: [4, 3] },
  { vmid: 109, cell: [3, 2] },
  { vmid: 114, cell: [3, 1] },
  { vmid: 113, cell: [2, 2] },
  { vmid: 108, cell: [1, 2] },
  { vmid: 111, cell: [1, 3] },
  { vmid: 112, cell: [2, 3] },
  { vmid: 100, cell: [1, 4, 4], name: "Media" },
];

export interface MachineData {
  services: ServicesResponse;
  map: ArchMap | null;
  host: HostStatus | null;
  storage: StorageResponse | null;
  unmapped?: MapContainer[];
}

export type State = "up" | "down" | "maintenance" | "unknown" | "restarting";
export type Tone = "err" | "warn" | "quiet";

export interface Fill {
  used: number;
  total: number;
}

export interface Item {
  id: string;
  name: string;
  state: State;
  since: string | null;
  until: string | null;
  muted: boolean;
  settable: boolean;
  openUrl: string | null;
  needs: string[];
  box: string | null;
  private: boolean;
  app: boolean;
}

export interface Stats {
  memory: Fill | null;
  disk: Fill | null;
  cpu: number | null;
}

const NO_STATS: Stats = { memory: null, disk: null, cpu: null };

export interface Box {
  key: string;
  vmid: number | null;
  name: string;
  services: Item[];
  state: State;
  line: { text: string; tone: Tone } | null;
  stats: Stats;
  uptime: number | null;
  stopped: boolean;
  listed: boolean;
  cell: Cell | null;
  move: Move | null;
  problem: Problem | null;
}

export interface Side {
  id: string;
  name: string;
  at: "you" | "outside";
  state: State | null;
  services: string[];
}

export interface Link {
  from: string;
  to: string;
  broken: boolean;
}

export interface Pool extends Fill {
  name: string;
  free: number;
}

export interface Host {
  name: string;
  down: boolean;
  item: Item | null;
  uptime: number | null;
  memory: Fill | null;
  cpu: number | null;
  pool: Pool | null;
  pools: Pool[];
}

export interface Machine {
  host: Host;
  boxes: Box[];
  sides: Side[];
  links: Link[];
  switchedOff: string[];
  library: StorageResponse["media"] | null;
  checkedAt: string | null;
  readAt: string | null;
  checking: boolean;
  stale: boolean;
  missed: boolean;
  history: boolean;
}

export type Target = { kind: "service" | "box" | "side"; id: string } | { kind: "machine" };
export interface Ref {
  text: string;
  to: Target;
}
export type Bit = string | Ref | { more: Ref[]; as: string };

export const boxPart = (key: string) => `box:${key}`;
export const sidePart = (id: string) => `side:${id}`;
export const itemsOf = (m: Machine) => m.boxes.flatMap((b) => b.services);
export const nearlyFull = (fill: Fill | null) => !!fill && fill.used / fill.total >= NEARLY_FULL;
export const percent = (fill: Fill) => Math.round((fill.used / fill.total) * 100);
export const targetOfBox = (box: Box): Target =>
  box.services.length === 1 ? { kind: "service", id: box.services[0].id } : { kind: "box", id: box.key };

const fill = (used?: number | null, total?: number | null): Fill | null => (used != null && total ? { used, total } : null);
const capital = (name: string) => name.charAt(0).toUpperCase() + name.slice(1);

function toItem(s: Service, moving: boolean, stopped: boolean): Item {
  const status = statusOf(s);
  const known = stopped && status !== "maintenance" ? "down" : status === "planned" ? "unknown" : status;
  return {
    id: s.id,
    name: s.name,
    state: moving ? "restarting" : known,
    since: known === status ? (s.state?.since ?? null) : null,
    until: s.state?.maintenance_until ?? null,
    muted: s.state?.muted ?? false,
    settable: !!s.state,
    openUrl: s.open_url,
    needs: s.depends_on,
    box: null,
    private: s.private,
    app: s.group === "apps",
  };
}

function boxState(services: Item[], stopped: boolean): State {
  for (const state of ["restarting", "down", "maintenance", "unknown"] as const) {
    if (services.some((s) => s.state === state)) return state;
  }
  return stopped ? "down" : services.length ? "up" : "unknown";
}

function missedBy(n: number, broken: number): string {
  if (!n) return "";
  return `, ${n} ${n === 1 ? "other misses" : "others miss"} ${broken === 1 ? "it" : "them"}`;
}

function boxLine(box: Box, items: Item[], now: number): Box["line"] {
  const { services } = box;
  if (box.move) return { text: MOVE_WORD[box.move.power], tone: "warn" };
  if (box.problem) return { text: box.problem.short, tone: "err" };
  const down = services.filter((s) => s.state === "down");
  const missing = dependents(items, down.map((s) => s.id)).length;
  if (box.stopped) return { text: `Stopped${missedBy(missing, 1)}`, tone: "err" };
  if (down.length > 1) return { text: `${down.length} of ${services.length} are down${missedBy(missing, down.length)}`, tone: "err" };
  if (down.length && services.length > 1) return { text: `${down[0].name} is down${missedBy(missing, 1)}`, tone: "err" };
  if (down.length) {
    const since = down[0].since;
    return { text: missing ? `Down${missedBy(missing, 1)}` : since ? `Down since ${clock(since, now)}` : "Down", tone: "err" };
  }
  const paused = services.filter((s) => s.state === "maintenance");
  if (paused.length) return { text: services.length === 1 ? "In maintenance" : `${paused[0].name} is in maintenance`, tone: "warn" };
  if (nearlyFull(box.stats.disk)) return { text: `Disk ${percent(box.stats.disk!)}% full`, tone: "warn" };
  if (!box.listed) return { text: "New, not set up here", tone: "quiet" };
  const unknown = services.filter((s) => s.state === "unknown");
  if (unknown.length) return { text: services.length === 1 ? "Not checked" : `${count(unknown.length, "service")} not checked`, tone: "quiet" };
  return null;
}

function spelled(problem: Problem, data: MachineData, vmid: number, now: number, revealed: boolean): Problem | null {
  if (problem.text !== null) return problem;
  const names = waitingFor(data, vmid, now, revealed).map((s) => s.name);
  return names.length ? { ...problem, text: `It restarted, but ${listed(names)} ${names.length === 1 ? "hasn't" : "haven't"} passed a check yet.` } : null;
}

function boxesOf(data: MachineData, revealed: boolean, moves: Moves, problems: Problems, now: number): Box[] {
  const live = new Map<number, MapContainer>(data.map?.nodes.flatMap((n) => n.containers.map((c) => [c.vmid, c] as const)));
  const disks = new Map(data.storage?.containers.map((c) => [c.vmid, c] as const));
  const known = data.services.services.filter((s) => s.lifecycle !== "planned" && s.id !== HOST_ID);
  const groups = new Map<string, Service[]>();
  for (const s of visibleServices(known, revealed)) {
    const key = String(s.container ?? s.id);
    groups.set(key, [...(groups.get(key) ?? []), s]);
  }
  const owned = new Set(data.services.services.map((s) => s.container));
  for (const c of disks.values()) if (c.status === "running" && !owned.has(c.vmid)) groups.set(String(c.vmid), []);

  const boxes = [...groups].map(([key, services]): Box => {
    const vmid = services.length ? services[0].container : Number(key);
    const c = vmid === null ? undefined : live.get(vmid);
    const d = vmid === null ? undefined : disks.get(vmid);
    const move = (vmid !== null && moves[vmid]) || null;
    const stopped = (c?.status ?? d?.status ?? services[0]?.live?.container_status) === "stopped";
    const items = services.map((s) => ({ ...toItem(s, !!move, stopped), box: key }));
    const home = PLACES.find((p) => p.vmid === vmid);
    const given = home?.name ?? capital(c?.name ?? d?.name ?? `Container ${key}`);
    return {
      key,
      vmid,
      name: items.length === 1 ? items[0].name : given,
      services: items,
      state: boxState(items, stopped),
      line: null,
      stats: stopped ? NO_STATS : {
        memory: fill(c?.mem_used_bytes, c?.mem_total_bytes),
        disk: fill(c?.disk_used_bytes ?? d?.used_bytes, c?.disk_total_bytes ?? d?.total_bytes),
        cpu: c?.cpu_percent ?? null,
      },
      uptime: c?.uptime_seconds || null,
      stopped,
      listed: items.length > 0,
      cell: home?.cell ?? null,
      move,
      problem: vmid !== null && problems[vmid] ? spelled(problems[vmid], data, vmid, now, revealed) : null,
    };
  });
  const place = (b: Box) => {
    const at = PLACES.findIndex((p) => p.vmid === b.vmid);
    if (at >= 0) return at;
    return PLACES.length + (b.services.some((s) => s.private) ? 2 : b.listed ? 0 : 1);
  };
  boxes.sort((a, b) => place(a) - place(b) || (a.vmid ?? 0) - (b.vmid ?? 0));
  const all = boxes.flatMap((b) => b.services);
  for (const box of boxes) box.line = boxLine(box, all, now);
  addMissing(boxes);
  return boxes;
}

function addMissing(boxes: Box[]) {
  const items = boxes.flatMap((b) => b.services);
  const down = items.filter((s) => s.state === "down" || s.state === "restarting");
  for (const box of boxes) {
    if (box.line) continue;
    const lost = down.filter((s) => s.box !== box.key && dependents(items, [s.id]).some((n) => n.box === box.key));
    if (lost.length) box.line = { text: `Missing ${lost[0].name}${lost.length > 1 ? ` and ${lost.length - 1} more` : ""}`, tone: "quiet" };
  }
}

export function dependents(items: Item[], ids: string[]): Item[] {
  const found: Item[] = [];
  let edge = ids;
  while (edge.length) {
    const next = items.filter((s) => !ids.includes(s.id) && !found.includes(s) && s.needs.some((n) => edge.includes(n)));
    found.push(...next);
    edge = next.map((s) => s.id);
  }
  return found;
}

const SIDE_STATE: Record<string, State> = { up: "up", down: "down", maintenance: "maintenance", unknown: "unknown" };

function sidesAndLinks(map: ArchMap | null, boxes: Box[]): Pick<Machine, "sides" | "links"> {
  if (!map) return { sides: [], links: [] };
  const items = boxes.flatMap((b) => b.services);
  const nodes = new Map(map.nodes.map((n) => [n.id, n]));
  const edges = map.edges.filter((e) => !e.watch);
  const inside = (id: string) => {
    const node = nodes.get(id);
    return node?.kind === "homelab" ? items.filter((s) => node.services.some((n) => n.id === s.id)) : [];
  };
  const sides = map.nodes
    .filter((n) => n.kind !== "homelab")
    .sort((a, b) => a.row - b.row)
    .map((n): Side => {
      const outside = n.kind === "external";
      const near = edges.flatMap((e) => (outside ? e.to === n.id && [e.from] : e.from === n.id && [e.to]) || []);
      return {
        id: n.id,
        name: n.label,
        at: outside ? "outside" : "you",
        state: outside && n.status ? SIDE_STATE[n.status] : null,
        services: near.flatMap(inside).map((s) => s.id),
      };
    });
  const ends = (id: string) => {
    if (nodes.get(id)?.kind !== "homelab") return [sidePart(id)];
    const held = inside(id).map((s) => boxPart(s.box!));
    const share = (part: string) => held.filter((p) => p === part).length;
    return [...new Set(held)].sort((a, b) => share(b) - share(a)).slice(0, 1);
  };
  const links = new Map<string, Link>();
  const isDown = (id: string) => items.some((s) => s.id === id && s.state === "down");
  const gone = new Set([
    ...boxes.filter((b) => b.services.length && b.services.every((s) => s.state === "down")).map((b) => boxPart(b.key)),
    ...sides.filter((s) => s.state === "down").map((s) => sidePart(s.id)),
  ]);
  for (const e of edges)
    for (const from of ends(e.from))
      for (const to of ends(e.to)) {
        if (from === to) continue;
        const key = `${from} > ${to}`;
        const wants = nodes.get(e.from)?.kind === "client" ? inside(e.to).map((s) => s.id) : inside(e.from).flatMap((s) => s.needs);
        const lost = wants.some((id) => isDown(id) && items.some((s) => s.id === id && boxPart(s.box!) === to));
        links.set(key, { from, to, broken: lost || gone.has(to) || !!links.get(key)?.broken });
      }
  return { sides, links: [...links.values()] };
}

function hostOf({ services, host, storage }: MachineData): Host {
  const service = services.services.find((s) => s.id === HOST_ID);
  const pools = (storage?.pools ?? [])
    .map((p): Pool => ({ name: p.name, used: p.used_bytes, total: p.total_bytes, free: p.free_bytes }))
    .sort((a, b) => b.used / b.total - a.used / a.total || a.name.localeCompare(b.name));
  return {
    name: "Proxmox",
    down: !!service && statusOf(service) === "down",
    item: service ? toItem(service, false, false) : null,
    uptime: host?.uptime_seconds ?? null,
    memory: fill(host?.mem_used_bytes, host?.mem_total_bytes),
    cpu: host?.cpu_percent ?? null,
    pool: pools[0] ?? null,
    pools,
  };
}

export function buildMachine(data: MachineData, revealed: boolean, moves: Moves, now: number, problems: Problems = {}, missed = false): Machine {
  const boxes = boxesOf(data, revealed, moves, problems, now);
  const { last_cycle_at, poller_running } = data.services;
  const owned = new Set(data.services.services.map((s) => s.container));
  return {
    host: hostOf(data),
    boxes,
    ...sidesAndLinks(data.map, boxes),
    switchedOff: (data.storage?.containers ?? []).filter((c) => c.status !== "running" && !owned.has(c.vmid)).map((c) => c.name).sort(),
    library: data.storage?.media ?? null,
    checkedAt: last_cycle_at,
    readAt: data.map?.generated_at ?? last_cycle_at,
    checking: poller_running,
    stale: missed || checksAreOld(data.services, now),
    missed,
    history: data.services.state_available,
  };
}

export function boxOf(m: Machine, target: Target | null): Box | null {
  if (!target) return null;
  if (target.kind === "box") return m.boxes.find((b) => b.key === target.id) ?? null;
  return target.kind === "service" ? (m.boxes.find((b) => b.services.some((s) => s.id === target.id)) ?? null) : null;
}

export const itemOf = (m: Machine, target: Target | null): Item | null =>
  target?.kind === "service" ? (itemsOf(m).find((s) => s.id === target.id) ?? null) : null;

export const sideOf = (m: Machine, target: Target | null): Side | null =>
  target?.kind === "side" ? (m.sides.find((s) => s.id === target.id) ?? null) : null;

export interface Lit {
  parts: Set<string>;
  services: Set<string>;
}

const stopping = (box: Box, target: Target): string[] =>
  target.kind === "service" && !box.move ? [target.id] : box.services.map((s) => s.id);

export function litBy(m: Machine, target: Target | null): Lit | null {
  if (!target || target.kind === "machine") return null;
  const side = sideOf(m, target);
  if (side) {
    const users = side.at === "outside" ? side.services : [];
    const boxes = m.boxes.filter((b) => b.services.some((s) => users.includes(s.id)));
    return { parts: new Set([sidePart(side.id), ...boxes.map((b) => boxPart(b.key))]), services: new Set(users) };
  }
  const box = boxOf(m, target);
  if (!box) return null;
  const own = stopping(box, target);
  const hit = dependents(itemsOf(m), own);
  const you = m.sides.filter((s) => s.at === "you" && s.services.some((id) => own.includes(id)));
  return {
    parts: new Set([boxPart(box.key), ...hit.map((s) => boxPart(s.box!)), ...you.map((s) => sidePart(s.id))]),
    services: new Set([...own, ...hit.map((s) => s.id)]),
  };
}

const HOUR = 3600;
const DAY = 24 * HOUR;

export function lasting(seconds: number): string {
  if (seconds < 60) return "less than a minute";
  if (seconds < HOUR) return count(Math.floor(seconds / 60), "minute");
  if (seconds < DAY) return count(Math.floor(seconds / HOUR), "hour");
  return count(Math.floor(seconds / DAY), "day");
}

export function clock(when: string | number, now: number): string {
  const date = new Date(when);
  const time = date.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
  const days = Math.round((new Date(now).setHours(0, 0, 0, 0) - new Date(when).setHours(0, 0, 0, 0)) / (DAY * 1000));
  if (days === 0) return time;
  if (days === 1) return `yesterday ${time}`;
  return `${date.toLocaleDateString("en-GB", { day: "numeric", month: "short" })} ${time}`;
}

const link = (s: Item): Ref => ({ text: s.name, to: { kind: "service", id: s.id } });
const NAMED = 3;

function join(bits: Bit[]): Bit[] {
  return bits.flatMap((bit, i) => (i === 0 ? [bit] : [i === bits.length - 1 ? " and " : ", ", bit]));
}

function few(refs: Ref[], most: number): Bit[] {
  if (refs.length <= most) return join(refs);
  const rest = refs.slice(NAMED);
  return join([...refs.slice(0, NAMED), { more: rest, as: `${rest.length} more` }]);
}

const names = (items: Item[]) => few(items.map(link), NAMED + 1);

function missingWords(items: Item[], broken: Item[]): string {
  const missing = dependents(items, broken.map((s) => s.id));
  if (!missing.length) return "";
  const what = missing.every((s) => s.app) ? "app" : "service";
  return `, and ${count(missing.length, what)} ${missing.length === 1 ? "is" : "are"} missing ${broken.length === 1 ? "it" : "them"}`;
}

const loses = (n: number) => (n === 1 ? "loses part of what it does" : "lose part of what they do");

export function headline(m: Machine, now: number): Bit[] {
  const wellWords = m.stale ? "was up at the last check." : "is up.";
  const whole = m.boxes.filter((b) => b.services.length > 1 && b.services.every((s) => s.state === "down"));
  const single = itemsOf(m).filter((s) => s.state === "down" && !whole.some((b) => b.key === s.box));
  const moving = m.boxes.filter((b) => b.move);
  const sentences: Bit[][] = [];
  if (m.host.down) sentences.push(["Proxmox isn't answering, so memory and disk are missing."]);
  for (const b of moving) sentences.push([`${b.name} is ${MOVE_WORD[b.move!.power].toLowerCase()}${missingWords(itemsOf(m), b.services)}.`]);
  const refOfBox = (b: Box): Ref => ({ text: b.name, to: targetOfBox(b) });
  const down = [...whole.map(refOfBox), ...single.map(link)];
  if (down.length) {
    const broken = itemsOf(m).filter((s) => s.state === "down");
    const since = down.length === 1 && single[0]?.since;
    const when = since ? ` since ${clock(since, now)}` : "";
    sentences.push([...few(down, NAMED), ` ${down.length === 1 ? "is" : "are"} down${when}${missingWords(itemsOf(m), broken)}.`]);
  }
  const missed = [...moving.flatMap((b) => b.services), ...itemsOf(m).filter((s) => s.state === "down")];
  const hurt = dependents(itemsOf(m), missed.map((s) => s.id)).length > 0;
  const minor = [
    ...itemsOf(m).filter((s) => s.state === "maintenance" || s.state === "unknown").map(link),
    ...m.boxes.filter((b) => b.problem || nearlyFull(b.stats.disk)).map(refOfBox),
    ...m.sides.filter((s) => s.state === "down").map((s): Ref => ({ text: s.name, to: { kind: "side", id: s.id } })),
  ].filter((ref, i, all) => all.findIndex((r) => r.text === ref.text) === i);
  if (!sentences.length && !minor.length) return [`Everything ${wellWords}`];
  if (!sentences.length && minor.length === 1) return [minor[0], " needs a look."];
  if (minor.length) sentences.push([{ more: minor, as: sentences.length ? `${minor.length} more` : `${minor.length} things` }, " to check."]);
  else if (!m.host.down && !hurt) sentences.push([`Everything else ${wellWords}`]);
  return sentences.flatMap((s, i) => (i ? [" ", ...s] : s));
}

export function checkedWords(m: Machine): { text: string; warn: boolean } {
  const when = m.checkedAt ? ago(m.checkedAt) : null;
  if (!m.checking) return { text: `Health checks aren't running.${when ? ` This is how it stood ${when}.` : ""}`, warn: true };
  const history = m.history ? "" : " The history can't be read right now.";
  return { text: `${when ? `Checked ${when}.` : "Not checked yet."}${history}`, warn: m.stale && !!when };
}

export function stateWords(m: Machine, target: Target, now: number): { text: string; tone: Tone } {
  const side = sideOf(m, target);
  if (side) {
    if (side.at === "you") return { text: "Yours", tone: "quiet" };
    if (side.state === "down") return { text: "Not set up", tone: "err" };
    return { text: side.state === "up" ? "Set up" : "Not checked", tone: "quiet" };
  }
  if (target.kind === "machine") {
    if (m.host.down) return { text: "Not answering", tone: "err" };
    if (m.host.item?.state === "maintenance") return { text: "In maintenance", tone: "warn" };
    const upNow = m.host.uptime ? !m.missed : !m.stale;
    if (!upNow && (m.host.uptime || m.host.item?.state === "up")) return { text: "Was up at the last check", tone: "quiet" };
    if (m.host.uptime) return { text: `Up for ${lasting(m.host.uptime)}`, tone: "quiet" };
    return { text: m.host.item?.state === "up" ? "Up" : "Not checked", tone: "quiet" };
  }
  const box = boxOf(m, target);
  if (!box) return { text: "", tone: "quiet" };
  const item = itemOf(m, target);
  if (!item) {
    if (!box.listed && m.missed) return { text: "Was running at the last check", tone: "quiet" };
    if (!box.listed) return { text: box.uptime ? `Running for ${lasting(box.uptime)}` : "Running", tone: "quiet" };
    const all = box.services.length;
    const inState = box.services.filter((s) => s.state === box.state).length;
    if (box.move) return { text: MOVE_WORD[box.move.power], tone: "warn" };
    if (box.stopped) return { text: "Stopped", tone: "err" };
    if (box.state === "up") return { text: m.stale ? `All ${all} were up at the last check` : `All ${all} up`, tone: "quiet" };
    if (box.state === "down") return { text: `${inState} of ${all} down`, tone: "err" };
    if (box.state === "maintenance") return { text: `${inState} of ${all} in maintenance`, tone: "warn" };
    return { text: `${inState} of ${all} not checked`, tone: "quiet" };
  }
  const muted = item.muted ? ". Alerts are muted" : "";
  switch (item.state) {
    case "restarting":
      return { text: MOVE_WORD[box.move?.power ?? "restart"], tone: "warn" };
    case "down":
      return { text: `${box.stopped ? "Stopped" : "Down"}${item.since ? ` since ${clock(item.since, now)}` : ""}${muted}`, tone: "err" };
    case "maintenance":
      return { text: `In maintenance${item.until ? ` until ${clock(item.until, now)}` : ""}${muted}`, tone: "warn" };
    case "unknown":
      return { text: `Not checked${muted}`, tone: "quiet" };
    default:
      if (m.stale) return { text: `Was up at the last check${muted}`, tone: "quiet" };
      return { text: `Up${item.since ? ` for ${lasting(Math.min((now - Date.parse(item.since)) / 1000, box.uptime ?? Infinity))}` : ""}${muted}`, tone: "quiet" };
  }
}

export function hitWords(m: Machine, target: Target): Bit[] {
  if (target.kind === "machine") return ["If this stops, everything on it stops."];
  const side = sideOf(m, target);
  if (side) {
    const near = itemsOf(m).filter((s) => side.services.includes(s.id));
    if (side.at === "you") return near.length ? ["It opens ", ...names(near), ". Nothing on the machine needs it."] : ["Nothing on the machine needs it."];
    if (!near.length) return ["Nothing on the machine uses it."];
    if (side.state === "down") return [...names(near), " can't use it until it is set up."];
    return ["If it stops answering, ", ...names(near), ` ${loses(near.length)}.`];
  }
  const box = boxOf(m, target)!;
  if (!box.listed) return ["It runs here, but the list of services doesn't have it. Its health isn't checked, and what needs it isn't known."];
  const item = itemOf(m, target);
  const own = stopping(box, target);
  const hit = dependents(itemsOf(m), own);
  if (box.move) {
    const what = box.services.length > 1 ? `Everything in ${box.name}` : "It";
    const rest: Bit[] = hit.length ? [" ", ...names(hit), hit.length === 1 ? " is missing it now." : " are missing it now."] : [];
    return [`${what} is stopped for a moment.`, ...rest];
  }
  const you = m.sides.filter((s) => s.at === "you" && s.services.some((id) => own.includes(id)));
  const reach = you.length ? [` ${listed(you.map((s) => s.name))} ${you.length === 1 ? "reaches" : "reach"} it directly.`] : [];
  if (!item) {
    const rest: Bit[] = hit.length ? [", and ", ...names(hit), ` ${loses(hit.length)}.`] : [". Nothing else shown here needs it."];
    return ["If this stops, everything in it stops", ...rest, ...reach];
  }
  const shared = box.services.length > 1 ? [` Restarting it restarts everything in ${box.name}.`] : [];
  if (!hit.length) return ["Nothing else shown here needs it.", ...reach, ...shared];
  if (item.state === "down") return [...names(hit), hit.length === 1 ? " is missing it now." : " are missing it now.", ...reach, ...shared];
  return ["If this stops, ", ...names(hit), ` ${loses(hit.length)}.`, ...reach, ...shared];
}

export function powerOf(box: Box): Power | null {
  if (box.vmid === null || !box.listed || noPowerWords(box.vmid)) return null;
  return box.stopped ? "start" : "restart";
}

export const noPowerWords = (vmid: number | null): string | null =>
  vmid !== null && NO_RESTART.includes(vmid) ? "It can't be restarted from here." : null;

export function confirmWords(m: Machine, box: Box): string[] {
  const own = box.services.map((s) => s.id);
  const missing = dependents(itemsOf(m), own).map((s) => s.name);
  if (box.stopped) {
    const back = missing.length ? `${listed(missing)} ${missing.length === 1 ? "gets" : "get"} it back then.` : "Nothing else shown here is waiting for it.";
    return [`${box.name} takes about 10 to 30 seconds to come up.`, back];
  }
  const stops =
    box.services.length === 1
      ? `${box.name} stops for about 10 to 30 seconds, with anything else in its container.`
      : `${listed(box.services.map((s) => s.name))} stop for about 10 to 30 seconds, with anything else in their container.`;
  const misses = missing.length ? `Meanwhile ${listed(missing)} ${loses(missing.length)}.` : "Nothing else shown here needs it.";
  const page = own.includes(CONSOLE_ID) ? "This page stops answering until it is back." : own.includes(GATEWAY_ID) ? "This page can't refresh until it is back." : null;
  return [stops, misses, ...(page ? [page] : [])];
}

const BOOT_SLACK_MS = 2_000;
const CHECK_ROUND_MS = 10_000;

export const mapped = (map: ArchMap | null): MapContainer[] => map?.nodes.flatMap((n) => n.containers) ?? [];

function bootOf({ map, unmapped = [] }: MachineData, vmid: number, now: number): number | null {
  const container = [...mapped(map), ...unmapped].find((c) => c.vmid === vmid);
  return container?.status === "running" ? now - container.uptime_seconds * 1000 : null;
}

export function bootedSince(data: MachineData, vmid: number, askedAt: number, now: number): boolean | null {
  const bootedAt = bootOf(data, vmid, now);
  return bootedAt === null ? null : bootedAt >= askedAt - BOOT_SLACK_MS;
}

function waitingFor(data: MachineData, vmid: number, now: number, revealed: boolean): Service[] {
  const bootedAt = bootOf(data, vmid, now) ?? Infinity;
  return visibleServices(data.services.services, revealed).filter((s) => {
    if (s.container !== vmid || s.lifecycle === "planned" || !s.live) return false;
    return !s.live.checked_ok || !s.live.checked_at || Date.parse(s.live.checked_at) <= bootedAt + CHECK_ROUND_MS;
  });
}

export const isBack = (data: MachineData, vmid: number, askedAt: number, now: number, revealed: boolean): boolean =>
  !!bootedSince(data, vmid, askedAt, now) && !waitingFor(data, vmid, now, revealed).length;

export interface Moment {
  key: string;
  at: number;
  text: string;
  small: string | null;
  move: boolean;
}

export const settledMoments = (moments: Moment[], move: Move | null): Moment[] =>
  move ? moments.filter((m) => !m.move || m.at < move.askedAt - BOOT_SLACK_MS) : moments;

function detailWords(detail: string | null): string | null {
  if (!detail) return null;
  if (/time.?out|timed out|refused|unreachable|connect/i.test(detail)) return "didn't answer";
  if (/^HTTP \d/i.test(detail)) return "answered with an error";
  if (/^container (stopped|missing)/i.test(detail)) return detail.endsWith("missing") ? "its container is gone" : "its container was stopped";
  return detail;
}

const TASK_WORDS: Record<string, string> = {
  vzstart: "Started",
  vzstop: "Stopped",
  vzshutdown: "Shut down",
  vzreboot: "Restarted",
  vzsuspend: "Paused",
  vzresume: "Resumed",
};

export function momentsOf(details: ServiceDetail[], tasks: LifecycleTask[], boxName: string): Moment[] {
  const several = details.length > 1;
  const changes = details.flatMap((d) =>
    (d.events ?? []).map((e): Moment => {
      const words = e.up ? (several ? "came back" : "Came back") : several ? "went down" : "Went down";
      return {
        key: `${d.id} ${e.at} ${e.up}`,
        at: Date.parse(e.at),
        text: several ? `${d.name} ${words}` : words,
        small: e.in_maintenance ? "during maintenance" : e.up ? null : detailWords(e.detail),
        move: false,
      };
    })
  );
  const moves = tasks.map((t): Moment => ({
    key: `${t.type} ${t.start_time}`,
    at: t.start_time * 1000,
    text: boxName ? `${boxName}: ${(TASK_WORDS[t.type] ?? t.type).toLowerCase()}` : (TASK_WORDS[t.type] ?? t.type),
    small: null,
    move: true,
  }));
  return [...changes, ...moves].sort((a, b) => b.at - a.at);
}
