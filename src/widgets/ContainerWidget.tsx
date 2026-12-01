import { cn } from "@/lib/utils";

import { CardAnswer, CardFrame, CardHeader, MeterRow, Num } from "./card/frame";
import { Dot, Meter, meterTone, TONE_TEXT, type Tone } from "./card/marks";
import { plural, span } from "./card/units";

interface ContainerWidgetProps {
  vmid: number;
  name: string;
  status: string;
  cpu_percent?: number | null;
  mem_used_bytes?: number | null;
  mem_total_bytes?: number | null;
  disk_used_bytes?: number | null;
  disk_total_bytes?: number | null;
  cpus?: number | null;
  uptime_seconds?: number | null;
  config?: {
    cores?: number | null;
    memory_mb?: number | null;
    swap_mb?: number | null;
    onboot?: boolean | null;
  } | null;
  recent_lifecycle?: { type: string; status?: string | null; start_time?: number | null }[] | null;
}

const MIB = 1024 ** 2;

/** "339 MB" under a GiB, "7.2 GB" above. */
function size(bytes: number): string {
  return bytes < 1024 * MIB ? `${Math.round(bytes / MIB)} MB` : `${(bytes / (1024 * MIB)).toFixed(1)} GB`;
}

const share = (used?: number | null, total?: number | null) => (used != null && total ? used / total : null);

/** "Aug 15", from the newest start in the container's task history. */
function lastStart(events: ContainerWidgetProps["recent_lifecycle"]): string | null {
  const starts = (events ?? []).filter((e) => e.type === "vzstart" && e.start_time != null).map((e) => e.start_time!);
  if (!starts.length) return null;
  return new Date(Math.max(...starts) * 1000).toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

/** "1 core · 768 MB · 512 MB swap · starts on boot". */
function configLine(config: ContainerWidgetProps["config"], cpus?: number | null): string | null {
  const cores = config?.cores ?? cpus;
  const parts = [
    cores != null && plural(cores, "core", "cores"),
    config?.memory_mb != null && `${config.memory_mb} MB`,
    config?.swap_mb ? `${config.swap_mb} MB swap` : null,
    config?.onboot && "starts on boot",
  ].filter(Boolean);
  return parts.length ? parts.join(" · ") : null;
}

/** Whether the container is healthy, and how close each of CPU, memory and disk is to its limit. */
export function ContainerWidget(props: ContainerWidgetProps) {
  const { vmid, name, status, cpu_percent } = props;
  const running = status === "running";
  const cpu = cpu_percent != null ? cpu_percent / 100 : null;
  const mem = share(props.mem_used_bytes, props.mem_total_bytes);
  const disk = share(props.disk_used_bytes, props.disk_total_bytes);
  const worst = Math.max(cpu ?? 0, mem ?? 0, disk ?? 0);
  const tone: Tone = !running ? "err" : meterTone(worst);
  const answer = !running ? `${name} is ${status}` : tone === "ok" ? `${name} is healthy` : tone === "warn" ? `${name} is running high` : `${name} is near a limit`;
  const started = lastStart(props.recent_lifecycle);
  const config = configLine(props.config, props.cpus);
  const foot = [config, started && `last start ${started}`].filter(Boolean).join(" · ");

  return (
    <CardFrame>
      <CardHeader
        right={
          <>
            <Dot tone={running ? "ok" : "err"} />
            {status}
          </>
        }
      >
        Container {vmid}
      </CardHeader>
      <CardAnswer className={cn("line-clamp-2", tone !== "ok" && TONE_TEXT[tone])} tail={running && props.uptime_seconds ? `up ${span(props.uptime_seconds)}` : undefined}>
        {answer}
      </CardAnswer>

      {running && (
        <>
          {cpu != null && (
            <MeterRow label="CPU" value={<Num>{cpu_percent}%</Num>}>
              <Meter share={cpu} />
            </MeterRow>
          )}
          {mem != null && (
            <MeterRow label="Memory" value={<Num>{Math.round(mem * 100)}% · {size(props.mem_used_bytes!)}</Num>}>
              <Meter share={mem} />
            </MeterRow>
          )}
          {disk != null && (
            <MeterRow label="Disk" value={<Num>{Math.round(disk * 100)}% · {size(props.disk_used_bytes!)}</Num>}>
              <Meter share={disk} />
            </MeterRow>
          )}
        </>
      )}
      {foot && <div className="mt-1.5 text-caption [overflow-wrap:anywhere] text-card-ink-3">{foot}</div>}
    </CardFrame>
  );
}
