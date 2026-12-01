import type { ReactNode } from "react";

import { CardAnswer, CardFrame, CardHeader, CardSection, MeterRow, MoreLine, Num } from "./card/frame";
import { Dot, Meter, StackedMeter, type MeterTone } from "./card/marks";
import { gb } from "./card/units";

interface StoragePool {
  name: string;
  total_bytes: number;
  free_bytes: number;
  used_bytes?: number | null;
}

interface SizedCount {
  count: number;
  bytes?: number | null;
}

interface StorageContainer {
  vmid: number;
  name: string;
  status: string;
  used_bytes?: number | null;
  total_bytes?: number | null;
}

interface StorageWidgetProps {
  pools: StoragePool[];
  media: {
    free_bytes?: number | null;
    pool?: string | null;
    series?: SizedCount | null;
    movies?: SizedCount | null;
    downloads?: { not_imported: SizedCount; bytes?: number | null } | null;
  };
  containers?: StorageContainer[] | null;
}

const POOL_ROWS = 3;
const CONTAINER_ROWS = 3;

const usedOf = (p: StoragePool) => p.used_bytes ?? Math.max(0, p.total_bytes - p.free_bytes);
const shareOf = (used: number, total: number) => (total > 0 ? used / total : 0);

/** What fills the media pool: everything else, the library, imported downloads, stuck downloads. */
export function mediaParts(pool: StoragePool, media: StorageWidgetProps["media"]): { share: number; tone: MeterTone }[] | null {
  const library = (media.series?.bytes ?? 0) + (media.movies?.bytes ?? 0);
  const downloads = media.downloads?.bytes ?? 0;
  const stuck = Math.min(media.downloads?.not_imported.bytes ?? 0, downloads);
  if (!library && !downloads) return null;
  const t = pool.total_bytes;
  const rest = Math.max(0, usedOf(pool) - library - downloads);
  return [
    { share: rest / t, tone: "mut" },
    { share: library / t, tone: "info" },
    { share: (downloads - stuck) / t, tone: "ok" },
    { share: stuck / t, tone: "warn" },
  ];
}

/** Room left: the media pool first with what fills it, the other pools, then the largest containers. */
export function StorageWidget({ pools, media, containers }: StorageWidgetProps) {
  const stuck = media.downloads?.not_imported.count ?? 0;
  const mediaPool = pools.find((p) => p.name === media.pool) ?? null;
  const ordered = mediaPool ? [mediaPool, ...pools.filter((p) => p !== mediaPool)] : pools;
  const shown = ordered.slice(0, POOL_ROWS);
  const parts = mediaPool ? mediaParts(mediaPool, media) : null;
  const running = (containers ?? []).filter((c) => c.status === "running" && c.used_bytes != null);
  const largest = [...running].sort((a, b) => b.used_bytes! - a.used_bytes!).slice(0, CONTAINER_ROWS);
  const stopped = (containers ?? []).filter((c) => c.status !== "running").length;
  const morePools = ordered.length - shown.length;

  let answer: ReactNode = "No storage reported";
  let tail: string | undefined;
  if (media.free_bytes != null) {
    answer = `${gb(media.free_bytes)} GB free for media`;
    if (mediaPool) tail = `pool ${Math.round(shareOf(usedOf(mediaPool), mediaPool.total_bytes) * 100)}% full`;
  } else if (pools.length) {
    const roomiest = [...pools].sort((a, b) => b.free_bytes - a.free_bytes)[0];
    answer = `${gb(roomiest.free_bytes)} GB free on ${roomiest.name}`;
  }

  return (
    <CardFrame>
      <CardHeader
        right={
          stuck > 0 ? (
            <>
              <Dot tone="warn" />
              {stuck} not imported
            </>
          ) : undefined
        }
      >
        Storage
      </CardHeader>
      <CardAnswer tail={tail}>{answer}</CardAnswer>

      {shown.map((pool) => (
        <MeterRow
          key={pool.name}
          label={pool.name}
          value={
            <Num>
              {gb(usedOf(pool))} / {gb(pool.total_bytes)}
            </Num>
          }
        >
          {pool === mediaPool && parts ? <StackedMeter thick parts={parts} /> : <Meter thick share={shareOf(usedOf(pool), pool.total_bytes)} />}
        </MeterRow>
      ))}
      {parts && (
        <div className="mt-0.5 mb-2 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-caption text-card-ink-3">
          <Legend tone="mut">containers</Legend>
          <Legend tone="info">library</Legend>
          <Legend tone="ok">downloads</Legend>
          <Legend tone="warn">not imported</Legend>
        </div>
      )}
      {morePools > 0 && <MoreLine>+{morePools} more pools</MoreLine>}

      {largest.length > 0 && (
        <>
          <CardSection right="used of own disk">Largest containers</CardSection>
          {largest.map((c) => (
            <MeterRow key={c.vmid} width="name" label={c.name} value={<Num className="text-card-ink-3">{gb(c.used_bytes!)} GB</Num>}>
              <Meter share={c.total_bytes ? c.used_bytes! / c.total_bytes : 0} />
            </MeterRow>
          ))}
          {(running.length > largest.length || stopped > 0) && (
            <MoreLine>
              {[running.length > largest.length && `+${running.length - largest.length} more running`, stopped > 0 && `${stopped} stopped`]
                .filter(Boolean)
                .join(" · ")}
            </MoreLine>
          )}
        </>
      )}
    </CardFrame>
  );
}

function Legend({ tone, children }: { tone: MeterTone; children: string }) {
  return (
    <span className="inline-flex items-center gap-1">
      {tone === "mut" ? <span aria-hidden="true" className="inline-block size-2 rounded-full bg-card-ink-3/60" /> : <Dot tone={tone} />}
      {children}
    </span>
  );
}
