import type { ServiceDetail, ServiceEvent, ServicesResponse, ServiceStateUpdate } from "@/api/homelab";

import { ago, createLab, hostAnswer, mapAnswer, storageAnswer, type DataSet, type Lab } from "./data";

const FAILS_FOR_MS = 4_000;
const BOOT_MS = 5_000;
const CHECK_MS = 17_000;
const STALE_MS = 12 * 60_000;
const DAY_MS = 86_400_000;

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
const refused = (status: number) => json({ detail: "made up" }, status);

function eventsOf(lab: Lab, id: string): ServiceEvent[] {
  const service = lab.services.find((s) => s.id === id)!;
  const past = (days: number, minutes: number, detail: string): ServiceEvent[] => [
    { at: ago(days * DAY_MS - minutes * 60_000), up: true, detail: "HTTP 200", in_maintenance: false },
    { at: ago(days * DAY_MS), up: false, detail, in_maintenance: false },
  ];
  const earlier = id === "flaresolverr" ? [...past(3, 14, "timeout"), ...past(9, 3, "HTTP 502"), ...past(16, 41, "timeout")] : id === "postgres" ? past(11, 2, "timeout") : [];
  const now = service.live?.up === false ? [{ at: service.state?.since ?? ago(0), up: false, detail: service.live.detail, in_maintenance: false }] : [];
  return [...now, ...earlier];
}

export function createHomelabServer(set: DataSet) {
  const lab = createLab(set);
  const born = Date.now();
  let offline = false;

  const services = (): ServicesResponse => ({
    poller_running: true,
    last_cycle_at: ago(set === "stale" ? STALE_MS : 25_000),
    state_available: set !== "nohistory",
    summary: { up: 0, down: 0, unknown: 0 },
    services: lab.services,
  });

  const move = (vmid: number, type: string) => {
    const inside = lab.services.filter((s) => s.container === vmid);
    lab.tasks[vmid] = [{ type, user: "gateway@pve", status: "OK", start_time: Date.now() / 1000, end_time: null }, ...(lab.tasks[vmid] ?? [])];
    if (set === "restarting") return;
    setTimeout(() => {
      const booted = Date.now();
      Object.defineProperty(lab.uptime, vmid, { get: () => (Date.now() - booted) / 1000, configurable: true, enumerable: true });
      for (const s of inside) s.live = { up: false, detail: "starting", latency_ms: null, checked_at: ago(60_000), checked_ok: false, container_status: "running" };
    }, BOOT_MS);
    setTimeout(() => {
      for (const s of inside) {
        s.live = { up: true, detail: "HTTP 200", latency_ms: 14, checked_at: ago(0), checked_ok: true, container_status: "running" };
        if (s.state) s.state = { ...s.state, since: ago(0) };
      }
    }, CHECK_MS);
  };

  const save = (id: string, body: ServiceStateUpdate) => {
    const service = lab.services.find((s) => s.id === id)!;
    const state = { ...service.state! };
    if (body.muted !== undefined) state.muted = body.muted;
    if (body.maintenance_minutes !== undefined) {
      state.in_maintenance = body.maintenance_minutes > 0;
      state.maintenance_until = state.in_maintenance ? new Date(Date.now() + body.maintenance_minutes * 60_000).toISOString() : null;
    }
    service.state = state;
    return json({ id, state });
  };

  const answer = async (url: URL, init?: RequestInit): Promise<Response> => {
    const path = url.pathname.replace(/^\/(api|gw)(?=\/)/, "").replace(/\/$/, "");
    if (!path.startsWith("/homelab")) return refused(404);
    if (set === "loading") return new Promise(() => undefined);
    if (offline || (set === "error" && Date.now() - born < FAILS_FOR_MS)) return refused(503);
    const proxmox = set !== "nostats";
    if (path === "/homelab/services") return json(services());
    if (path === "/homelab/map") return json(mapAnswer(lab, set, ago(set === "stale" ? STALE_MS : 0)));
    if (path === "/homelab/host") return proxmox ? json(hostAnswer()) : refused(503);
    if (path === "/homelab/storage") return proxmox ? json(storageAnswer(lab, set)) : refused(503);
    const [, kind, id, action] = path.match(/^\/homelab\/(services|containers)\/([^/]+)(?:\/(\w+))?$/) ?? [];
    if (kind === "services" && action === "state") return save(id, JSON.parse(String(init?.body)) as ServiceStateUpdate);
    if (kind === "services") {
      const found = lab.services.find((s) => s.id === id);
      if (!found) return refused(404);
      return json({ ...found, events: set === "nohistory" ? null : eventsOf(lab, id) } satisfies ServiceDetail);
    }
    if (kind !== "containers" || !proxmox) return refused(503);
    const vmid = Number(id);
    if (!action) return json({ vmid, name: "", status: "running", recent_lifecycle: lab.tasks[vmid] ?? [] });
    if (set === "restartfailed") return refused(502);
    move(vmid, action === "start" ? "vzstart" : "vzreboot");
    return json({ ok: true });
  };

  return { answer, goOffline: () => (offline = true) };
}
