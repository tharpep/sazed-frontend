import liveContainer from "./gateway/homelab_container.json";
import liveServices from "./gateway/homelab_services.json";
import liveStorage from "./gateway/homelab_storage.json";
import liveJobs from "./gateway/list_jobs.json";

// Live gateway output captured 2026-12-01 through the sazed MCP tools (GET only). The fixtures move
// the timestamps next to now so ages read the same on any day.
export { liveContainer, liveJobs, liveServices, liveStorage };

const GIB = 1024 ** 3;
const ago = (seconds: number) => new Date(Date.now() - seconds * 1000).toISOString();
const LONG = "An extremely long name that keeps going ".repeat(8).trim();

export const storageReal = liveStorage;

export const storageEmpty = { pools: [], media: {} };

export const storageLong = {
  ...liveStorage,
  pools: liveStorage.pools.map((p) => ({ ...p, name: `${p.name}-${LONG}` })),
  media: { ...liveStorage.media, pool: `local-lvm-${LONG}` },
  containers: liveStorage.containers.map((c) => ({ ...c, name: `${c.name}-${LONG}` })),
};

export const storageOversized = {
  pools: Array.from({ length: 12 }, (_, i) => ({
    name: `pool-${i}`,
    type: "zfspool",
    total_bytes: 4000 * GIB,
    free_bytes: (4000 - 360 * i) * GIB,
    used_bytes: 360 * i * GIB,
  })),
  media: {
    pool: "pool-11",
    free_bytes: 40 * GIB,
    series: { count: 900, bytes: 2100 * GIB },
    movies: { count: 4000, bytes: 1200 * GIB },
    downloads: { torrents: 800, bytes: 480 * GIB, not_imported: { count: 120, bytes: 90 * GIB } },
  },
  containers: Array.from({ length: 60 }, (_, i) => ({
    vmid: 200 + i,
    name: `container-${i}`,
    status: i % 7 ? "running" : "stopped",
    used_bytes: (1000 - i * 15) * GIB,
    total_bytes: 1024 * GIB,
  })),
};

export const containerReal = liveContainer;

export const containerStopped = {
  ...liveContainer,
  vmid: 107,
  name: "automations",
  status: "stopped",
  cpu_percent: 0,
  mem_used_bytes: 0,
  uptime_seconds: 0,
};

export const containerEmpty = { vmid: 102, name: "home-lab-dashboard", status: "stopped" };

export const containerLong = {
  ...liveContainer,
  name: LONG,
  cpu_percent: 93.5,
  mem_used_bytes: liveContainer.mem_total_bytes * 0.81,
};

export const containerOversized = {
  ...liveContainer,
  cpus: 128,
  cpu_percent: 99.9,
  mem_used_bytes: 990 * GIB,
  mem_total_bytes: 1000 * GIB,
  disk_used_bytes: 98_000 * GIB,
  disk_total_bytes: 100_000 * GIB,
  uptime_seconds: 3600 * 24 * 2000,
  config: { cores: 128, memory_mb: 1_024_000, swap_mb: 65_536, onboot: true, unprivileged: false },
  recent_lifecycle: Array.from({ length: 50 }, (_, i) => ({ type: i % 2 ? "vzstop" : "vzstart", status: "OK", start_time: 1786594938 - i * 86400 })),
};

export const homelabReal = { ...liveServices, last_cycle_at: ago(120) };

export const homelabDown = {
  summary: { up: 18, down: 1, unknown: 0 },
  last_cycle_at: ago(120),
  services: liveServices.services.map((s) =>
    s.id === "jellyseerr"
      ? { ...s, up: false, detail: "HTTP 502", since: ago(14 * 60), open_url: "https://sazed.tail77c590.ts.net/?open=service:jellyseerr" }
      : s
  ),
};

export const homelabEmpty = { summary: { up: 0, down: 0, unknown: 0 }, services: [] };

export const homelabLong = {
  summary: { up: 16, down: 3, unknown: 0 },
  last_cycle_at: ago(3600 * 30),
  services: liveServices.services.map((s, i) =>
    i < 3 ? { ...s, name: `${s.name} ${LONG}`, group: `${s.group}-${LONG}`, up: false, detail: `HTTP 502 ${LONG}`, since: ago(3600 * 5) } : s
  ),
};

export const homelabOversized = {
  summary: { up: 186, down: 12, unknown: 2 },
  last_cycle_at: ago(45),
  services: Array.from({ length: 200 }, (_, i) => ({
    id: `svc-${i}`,
    name: `Service ${i}`,
    group: ["sazed", "apps", "infra", "media", "games", "lab", "edge", "backup"][i % 8],
    container: 100 + (i % 20),
    lifecycle: i % 50 === 7 ? "planned" : "active",
    up: i % 50 === 7 ? null : i % 16 !== 3,
    detail: i % 16 === 3 ? "connection refused" : "HTTP 200",
    since: ago(i * 600),
    in_maintenance: i === 40,
    muted: false,
    open_url: `https://sazed.tail77c590.ts.net/?open=service:svc-${i}`,
  })),
};

/** Live jobs, re-dated so the newest is 8 hours old and the gaps between them hold. */
export const jobsReal = (() => {
  const newest = Date.parse(liveJobs.jobs[0].created_at);
  return { jobs: liveJobs.jobs.map((j) => ({ ...j, created_at: ago(8 * 3600 + (newest - Date.parse(j.created_at)) / 1000) })) };
})();

export const jobsEmpty = { jobs: [] };

export const jobsLong = {
  jobs: [
    { job_id: "a", kind: "code", status: "needs_input", title: LONG, created_at: ago(300) },
    { job_id: "b", kind: "a_new_kind_nobody_named", status: "running", title: LONG, created_at: ago(900) },
    { job_id: "c", status: "succeeded", title: null, created_at: null },
    { job_id: "d", kind: "research", status: "cancelled", title: LONG, created_at: ago(86400 * 40) },
  ],
};

const STATUSES = ["succeeded", "succeeded", "failed", "running", "succeeded", "needs_approval", "queued", "succeeded", "cancelled", "timed_out"];

export const jobsOversized = {
  jobs: Array.from({ length: 60 }, (_, i) => ({
    job_id: `job-${i}`,
    kind: ["research", "second_opinion", "code"][i % 3],
    status: STATUSES[i % STATUSES.length],
    title: `Job number ${i} with a title of ordinary length`,
    created_at: ago(i * 3600),
  })),
};
