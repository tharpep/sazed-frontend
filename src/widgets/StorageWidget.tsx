import type { ReactNode } from "react";

import { CardAnswer, CardFrame, CardHeader, CardSection, MeterRow, MoreLine, Num } from "./card/frame";
import { Dot, Meter, meterTone, StackedMeter, type MeterTone } from "./card/marks";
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
  const t = pool.total_bytes;
  if ((!library && !downloads) || !(t > 0)) return null;
  const rest = Math.max(0, usedOf(pool) - library - downloads);
  return [
    { share: rest / t, tone: "mut" },
    { share: library / t, tone: "info" },
    { share: (downloads - stuck) / t, tone: "ok" },
    { share: stuck / t, tone: "warn" },
  ];
}

const diskShare = (c: StorageContainer) => (c.used_bytes != null && c.total_bytes ? c.used_bytes / c.total_bytes : 0);
const isProblem = (share: number) => meterTone(share) !== "ok";

/** The media pool first, then the rest fullest first, so a cut never hides a nearly full pool. */
export function poolOrder(pools: readonly StoragePool[], mediaName?: string | null): StoragePool[] {
  const media = pools.find((p) => p.name === mediaName);
  const rest = pools.filter((p) => p !== media).sort((a, b) => shareOf(usedOf(b), b.total_bytes) - shareOf(usedOf(a), a.total_bytes));
  return media ? [media, ...rest] : rest;
}

/** Running containers near their disk limit first, fullest first, then the largest by bytes used. */
export function containerRows(running: readonly StorageContainer[]): StorageContainer[] {
  const problems = running.filter((c) => isProblem(diskShare(c))).sort((a, b) => diskShare(b) - diskShare(a));
  const rest = running.filter((c) => !problems.includes(c)).sort((a, b) => b.used_bytes! - a.used_bytes!);
  return [...problems, ...rest].slice(0, CONTAINER_ROWS);
}

/** Room left: the media pool first with what fills it, the other pools, then the largest containers. */
export function StorageWidget({ pools, media, containers }: StorageWidgetProps) {
  const stuck = media.downloads?.not_imported.count ?? 0;
  const mediaPool = pools.find((p) => p.name === media.pool) ?? null;
  const ordered = poolOrder(pools, media.pool);
  const shown = ordered.slice(0, POOL_ROWS);
  const parts = mediaPool ? mediaParts(mediaPool, media) : null;
  const live = (containers ?? []).filter((c) => c.status === "running");
  const running = live.filter((c) => c.used_bytes != null);
  const noData = live.length - running.length;
  const largest = containerRows(running);
  const stopped = (containers ?? []).filter((c) => c.status !== "running").length;
  const morePools = ordered.length - shown.length;
  const containerMore = [
    running.length > largest.length && `+${running.length - largest.length} more running`,
    noData > 0 && `${noData} without disk data`,
    stopped > 0 && `${stopped} stopped`,
  ]
    .filter(Boolean)
    .join(" · ");

  let answer: ReactNode = "No storage reported";
  let tail: string | undefined;
  if (media.free_bytes != null) {
    answer = `${gb(Math.max(0, media.free_bytes))} GB free for media`;
    if (mediaPool) tail = `pool ${Math.round(shareOf(usedOf(mediaPool), mediaPool.total_bytes) * 100)}% full`;
  } else if (pools.length) {
    const roomiest = [...pools].sort((a, b) => b.free_bytes - a.free_bytes)[0];
    answer = `${gb(Math.max(0, roomiest.free_bytes))} GB free on ${roomiest.name}`;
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
              <Meter share={diskShare(c)} />
            </MeterRow>
          ))}
        </>
      )}
      {containerMore && <MoreLine>{containerMore}</MoreLine>}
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
