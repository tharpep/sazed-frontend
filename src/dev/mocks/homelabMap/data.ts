import type { ArchMap, HostStatus, LifecycleTask, MapContainer, MapNodeKind, Service, ServiceGroup, StorageResponse } from "@/api/homelab";

export const DATA_SETS = [
  "real",
  "well",
  "worst",
  "private",
  "empty",
  "loading",
  "error",
  "stale",
  "nostats",
  "nohistory",
  "restarting",
  "restartfailed",
] as const;
export type DataSet = (typeof DATA_SETS)[number];

const GB = 1024 ** 3;
const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;

export const ago = (ms: number) => new Date(Date.now() - ms).toISOString();

export function lastNight(): string {
  const at = new Date();
  at.setHours(2, 30, 0, 0);
  if (at.getTime() > Date.now()) at.setDate(at.getDate() - 1);
  return at.toISOString();
}

type Row = [id: string, name: string, group: ServiceGroup, container: number | null, opens: boolean, needs: string[]];

const SERVICES: Row[] = [
  ["proxmox", "Proxmox host", "infra", null, true, []],
  ["postgres", "Postgres", "infra", 103, false, []],
  ["netguard", "AdGuard Home", "infra", 111, true, []],
  ["claude-code", "Claude Code host", "infra", 108, false, []],
  ["sazed-console", "Sazed console", "sazed", 106, true, ["sazed", "api-gateway"]],
  ["sazed", "Sazed agent", "sazed", 106, false, ["api-gateway", "postgres"]],
  ["api-gateway", "API gateway", "sazed", 104, false, ["postgres", "knowledge-base", "proxmox"]],
  ["knowledge-base", "Knowledge base", "sazed", 105, false, ["postgres"]],
  ["sazed-worker", "Sazed worker", "sazed", 110, false, ["sazed"]],
  ["vault", "Notes", "sazed", 109, false, []],
  ["browse-research", "Research browser", "sazed", 114, false, []],
  ["orchestrator", "Orchestrator host", "sazed", 113, false, []],
  ["jellyfin", "Jellyfin", "apps", 100, true, []],
  ["jellyseerr", "Seerr", "apps", 100, true, ["jellyfin", "radarr", "sonarr"]],
  ["radarr", "Radarr", "apps", 100, true, ["prowlarr", "qbittorrent"]],
  ["sonarr", "Sonarr", "apps", 100, true, ["prowlarr", "qbittorrent"]],
  ["prowlarr", "Prowlarr", "apps", 100, true, ["flaresolverr"]],
  ["qbittorrent", "qBittorrent", "apps", 100, true, []],
  ["flaresolverr", "FlareSolverr", "apps", 100, false, []],
  ["kavita", "Kavita", "apps", 100, true, []],
  ["suwayomi", "Suwayomi", "apps", 100, true, []],
  ["carousel-studio", "Carousel Studio", "apps", 112, true, []],
];

const PRIVATE: Row = ["private-app", "Private app", "apps", 101, true, []];

const MORE_MEDIA: Row[] = [
  ["subtitles", "Subtitles for every film and series", "apps", 100, true, ["radarr", "sonarr"]],
  ["audiobooks", "Audiobooks", "apps", 100, true, []],
  ["music", "Music", "apps", 100, true, []],
  ["photos", "Photos", "apps", 100, true, []],
  ["transcoder", "Transcoder", "apps", 100, false, ["jellyfin"]],
];

const LONG_NAMES: Record<string, string> = {
  "browse-research": "Research browser for reading long pages",
  orchestrator: "Orchestratorhostwithoutanyspaces",
};

export const CONTAINERS: Record<number, [name: string, memory: number, memoryMax: number, disk: number, diskMax: number, cpu: number]> = {
  100: ["media", 2.3, 8, 14.6, 31.2, 6],
  101: ["private-app", 3.5, 10, 25.5, 78.6, 3],
  103: ["postgres", 0.1, 2, 1.5, 15.6, 1],
  104: ["gateway", 0.2, 0.8, 4.6, 7.8, 2],
  105: ["knowledge", 0.1, 1.5, 4.0, 7.8, 0],
  106: ["sazed", 0.3, 0.8, 8.9, 15.6, 2],
  108: ["claude-code", 0.2, 3, 2.0, 31.2, 0],
  109: ["vault", 0.2, 1.5, 3.2, 15.6, 0],
  110: ["worker", 0.03, 3, 3.6, 19.5, 0],
  111: ["netguard", 0.2, 1, 1.4, 3.9, 0],
  112: ["carousel", 0.04, 0.5, 1.1, 1.9, 0],
  113: ["orchestrator", 0.04, 4, 2.2, 15.6, 0],
  114: ["browser", 0.03, 3, 2.1, 7.8, 0],
};

const SWITCHED_OFF: [number, string, number][] = [
  [102, "old-dashboard", 7.8],
  [107, "script-runner", 7.8],
  [900, "media-before-rebuild", 31.2],
];

const NEW_CONTAINER = 115;
const STOPPED_IN_WORST = [105, 112];
const NOT_CHECKED = ["orchestrator", "photos"];

type Node = [id: string, label: string, kind: MapNodeKind, row: number, services: string[]];

const NODES: Node[] = [
  ["phone", "iPhone", "client", 1, []],
  ["desktop", "Desktop", "client", 2, []],
  ["claude-code", "Claude Code", "client", 4, ["claude-code"]],
  ["console", "Console", "homelab", 2, ["sazed-console"]],
  ["proxmox", "Proxmox", "homelab", 6, ["proxmox"]],
  ["sazed", "Sazed", "homelab", 0.5, ["sazed"]],
  ["gateway", "Gateway", "homelab", 2.5, ["api-gateway"]],
  ["knowledge", "Knowledge", "homelab", 4.5, ["knowledge-base"]],
  ["worker", "Worker", "homelab", 0.5, ["sazed-worker"]],
  ["postgres", "Postgres", "homelab", 4.5, ["postgres"]],
  ["media", "Media apps", "homelab", 6, []],
  ["netguard", "AdGuard", "homelab", 6, ["netguard"]],
  ["vault", "Notes", "homelab", 4.9, ["vault"]],
  ["browser", "Browser", "homelab", 1.4, ["browse-research"]],
  ["orchestrator", "Orchestrator", "homelab", 7, ["orchestrator"]],
  ["anthropic", "Anthropic", "external", 0, []],
  ["gemini", "Gemini", "external", 1, []],
  ["github", "GitHub", "external", 2, []],
  ["google", "Google", "external", 3, []],
  ["pushover", "Pushover", "external", 4, []],
];

const WATCHED = ["gateway > media"];

const EDGES = [
  "phone > console",
  "desktop > console",
  "claude-code > gateway",
  "console > sazed",
  "console > gateway",
  "sazed > worker",
  "worker > browser",
  "gateway > vault",
  "sazed > gateway",
  "sazed > anthropic",
  "sazed > postgres",
  "gateway > knowledge",
  "knowledge > postgres",
  "gateway > postgres",
  "gateway > github",
  "gateway > google",
  "gateway > pushover",
  "gateway > media",
  "gateway > proxmox",
  "worker > anthropic",
  "worker > gemini",
  "worker > github",
];

export interface Lab {
  services: Service[];
  uptime: Record<number, number>;
  tasks: Record<number, LifecycleTask[]>;
}

export function createLab(set: DataSet): Lab {
  const worst = set === "worst";
  const rows = set === "empty" ? [] : [...SERVICES, ...(worst ? MORE_MEDIA : []), PRIVATE];
  const downSince = lastNight();
  const isDown = (id: string, vmid: number | null) => {
    if (set === "well") return false;
    if (set === "nostats" && id === "proxmox") return true;
    return id === "flaresolverr" || (worst && vmid !== null && STOPPED_IN_WORST.includes(vmid));
  };
  const services = rows.map(([id, name, group, container, opens, needs]): Service => {
    const down = isDown(id, container);
    const unchecked = worst && NOT_CHECKED.includes(id);
    const paused = worst && id === "netguard";
    const stopped = worst && container !== null && STOPPED_IN_WORST.includes(container);
    return {
      id,
      name: (worst && LONG_NAMES[id]) || name,
      group,
      container,
      lifecycle: "active",
      description: "",
      open_url: opens ? `https://${id}.example.test` : null,
      icon: null,
      depends_on: needs,
      repo: null,
      private: id === PRIVATE[0],
      live: unchecked
        ? null
        : {
            up: !down,
            detail: down ? (stopped ? "container stopped" : "timeout") : "HTTP 200",
            latency_ms: down ? null : 12,
            checked_at: ago(MINUTE / 2),
            checked_ok: !down,
            container_status: container === null || set === "nostats" ? null : stopped ? "stopped" : "running",
          },
      state:
        set === "nohistory"
          ? null
          : {
              since: unchecked ? null : down ? downSince : ago((id === "proxmox" ? 73 : 11) * DAY),
              maintenance_until: paused ? new Date(Date.now() + 42 * MINUTE).toISOString() : null,
              in_maintenance: paused,
              muted: false,
              notes: null,
            },
    };
  });
  const uptime = Object.fromEntries(Object.keys(CONTAINERS).map((vmid) => [vmid, vmid === "100" ? DAY / 1000 : (11 * DAY) / 1000]));
  const restarted = (at: number): LifecycleTask => ({ type: "vzreboot", user: "gateway@pve", status: "OK", start_time: (Date.now() - at) / 1000, end_time: null });
  const tasks = { 100: [restarted(DAY), restarted(19 * DAY)], 106: [restarted(11 * DAY)], 103: [restarted(11 * DAY)] };
  return { services, uptime, tasks };
}

const stoppedIn = (lab: Lab, vmid: number) => lab.services.some((s) => s.container === vmid && s.live?.container_status === "stopped");

function containerOf(lab: Lab, set: DataSet, vmid: number): MapContainer {
  const [name, memory, memoryMax, disk, diskMax, cpu] = CONTAINERS[vmid];
  const stopped = stoppedIn(lab, vmid);
  const used = set === "worst" && vmid === 109 ? 14.3 : disk;
  return {
    vmid,
    name,
    status: stopped ? "stopped" : "running",
    cpu_percent: stopped ? 0 : cpu,
    mem_used_bytes: stopped ? 0 : memory * GB,
    mem_total_bytes: memoryMax * GB,
    disk_used_bytes: stopped ? 0 : used * GB,
    disk_total_bytes: diskMax * GB,
    uptime_seconds: stopped ? 0 : lab.uptime[vmid],
  };
}

export function mapAnswer(lab: Lab, set: DataSet, generatedAt: string): ArchMap {
  const covered = NODES.flatMap((n) => n[4]);
  const nodes = set === "empty" ? [] : NODES;
  return {
    layout: { columns: [], row_height: 65, top: 40 },
    nodes: nodes.map(([id, label, kind, row, ids]) => {
      const inside = lab.services.filter((s) => (id === "media" ? s.group === "apps" && !covered.includes(s.id) : ids.includes(s.id)));
      const vmids = [...new Set(inside.flatMap((s) => (s.container === null ? [] : [s.container])))];
      const integration = kind === "external" && id !== "gemini";
      return {
        id,
        label,
        sub: null,
        kind,
        col: 0,
        row,
        status: integration ? (set === "worst" && id === "google" ? "down" : "up") : null,
        services: inside.map((s) => ({
          id: s.id,
          name: s.name,
          up: s.live?.up ?? null,
          detail: s.live?.detail ?? null,
          since: s.state?.since ?? null,
          in_maintenance: s.state?.in_maintenance ?? false,
          muted: s.state?.muted ?? false,
          container: s.container,
          private: s.private,
        })),
        containers: set === "nostats" ? [] : vmids.map((vmid) => containerOf(lab, set, vmid)),
        placed: true,
      };
    }),
    edges: nodes.length
      ? EDGES.map((edge) => {
          const [from, to] = edge.split(" > ");
          return { from, to, signals: [], quiet: true, watch: WATCHED.includes(edge), route: null };
        })
      : [],
    generated_at: generatedAt,
  };
}

export function hostAnswer(): HostStatus {
  return {
    cpu_percent: 9,
    mem_used_bytes: 6.4 * GB,
    mem_total_bytes: 15.6 * GB,
    rootfs_used_bytes: 33 * GB,
    rootfs_total_bytes: 68 * GB,
    uptime_seconds: (73 * DAY) / 1000,
    storage: [],
  };
}

const pool = (name: string, type: string, free: number, total: number) => ({
  name,
  type,
  used_bytes: (total - free) * GB,
  total_bytes: total * GB,
  free_bytes: free * GB,
});

export function storageAnswer(lab: Lab, set: DataSet): StorageResponse {
  const here = Object.keys(CONTAINERS).map(Number).filter(() => set !== "empty");
  return {
    pools: [pool("containers", "lvmthin", 48, 155), pool("system", "dir", 35, 68), pool("backup drive", "dir", 386, 457)],
    media: {
      vmid: 100,
      mount: "/srv/media",
      volume: null,
      pool: "containers",
      free_bytes: 48 * GB,
      series: { count: 12, bytes: 21 * GB },
      movies: { count: 17, bytes: 34 * GB },
      downloads: { torrents: 9, bytes: 18 * GB, not_imported: { count: 2, bytes: 3 * GB } },
    },
    containers: [
      ...here.map((vmid) => {
        const c = containerOf(lab, set, vmid);
        return { vmid, name: c.name, status: c.status, used_bytes: c.disk_used_bytes, total_bytes: c.disk_total_bytes };
      }),
      ...(set === "worst" ? [{ vmid: NEW_CONTAINER, name: "receipt-reader-trial", status: "running", used_bytes: 1.2 * GB, total_bytes: 7.8 * GB }] : []),
      ...(set === "empty" ? [] : SWITCHED_OFF.map(([vmid, name, disk]) => ({ vmid, name, status: "stopped", used_bytes: 0, total_bytes: disk * GB }))),
    ],
    errors: [],
  };
}
