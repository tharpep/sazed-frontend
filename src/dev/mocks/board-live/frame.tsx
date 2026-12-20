import { useEffect, useRef, useState, type ReactNode } from "react";
import { useSearchParams } from "react-router-dom";

import { Segmented } from "@/components/system";
import { DesktopChrome, PHONE, PhoneChrome, PhoneTitle, type ViewTab } from "../work-fit/frame";
import { NEEDS_MODES, type NeedsMode } from "./data";
import { BoardPanel, LiveStatus } from "./parts";
import { useLiveBoard } from "./sim";

const noop = () => undefined;

export const BESIDE_WIDTHS = [420, 560] as const;
export const FULL = { width: 1440, height: 900 };

const NOW_TABS: ViewTab<"now" | "board" | "projects" | "plans">[] = [
  { value: "now", label: "Now" },
  { value: "board", label: "Board", inert: true },
  { value: "projects", label: "Projects", inert: true },
  { value: "plans", label: "Plans", inert: true },
];

const NEEDS_LABEL: Record<NeedsMode, string> = {
  none: "None",
  quiet: "Quiet only",
  blocking: "Blocking",
  both: "Both",
  three: "Three blocking",
};

type Frame = "phone" | "desktop";
type Width = "beside" | "full";

function useNeeds(): NeedsMode {
  const [search] = useSearchParams();
  const value = search.get("needs");
  return NEEDS_MODES.find((m) => m === value) ?? "both";
}

export function PhoneBoard() {
  const live = useLiveBoard({ needs: useNeeds() });
  return (
    <PhoneChrome
      header={
        <PhoneTitle title="Work">
          <LiveStatus agoS={live.agoS} />
        </PhoneTitle>
      }
      tabs={NOW_TABS}
      view="now"
      onView={noop}
    >
      <BoardPanel live={live} size="narrow" />
    </PhoneChrome>
  );
}

export function BesideBoard() {
  const live = useLiveBoard({ needs: useNeeds() });
  return (
    <div className="flex h-dvh flex-col overflow-hidden bg-bg text-ink">
      <header className="flex h-(--title-h) flex-none items-center justify-between gap-3 border-b border-line px-4">
        <h1 className="text-title font-semibold text-ink">Now</h1>
        <LiveStatus agoS={live.agoS} />
      </header>
      <div className="min-h-0 flex-1 overflow-y-auto">
        <BoardPanel live={live} size="narrow" />
      </div>
    </div>
  );
}

export function FullBoard() {
  const live = useLiveBoard({ needs: useNeeds() });
  return (
    <div className="relative h-dvh overflow-hidden">
      <span className="absolute top-[21px] right-[330px] z-10">
        <LiveStatus agoS={live.agoS} />
      </span>
      <DesktopChrome tabs={NOW_TABS} view="now" onView={noop}>
        <div className="flex min-w-0 flex-1 flex-col overflow-y-auto pt-3">
          <BoardPanel live={live} size="wide" />
        </div>
      </DesktopChrome>
    </div>
  );
}

function Fit({ width, height, children }: { width: number; height: number; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const [room, setRoom] = useState<{ w: number; h: number } | null>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const observer = new ResizeObserver(([entry]) => setRoom({ w: entry.contentRect.width, h: entry.contentRect.height - 24 }));
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  const scale = room ? Math.min(1, room.w / width, room.h / height) : 1;
  return (
    <div ref={ref} className="flex h-full min-h-0 flex-col items-center gap-1.5">
      <div style={{ width: width * scale, height: height * scale }} className="flex-none">
        <div style={{ width, height, transform: `scale(${scale})`, transformOrigin: "top left" }}>{children}</div>
      </div>
      <span className="h-4 text-caption text-muted">{scale < 1 ? `Shown at ${Math.round(scale * 100)}% to fit; the frame is ${width}×${height}` : `${width}×${height}`}</span>
    </div>
  );
}

const FRAME_CLASS = "block rounded-xl border border-line bg-bg";

export function FrameMock() {
  const [search, setSearch] = useSearchParams();
  const frame: Frame = search.get("fit") === "desktop" ? "desktop" : "phone";
  const width: Width = search.get("width") === "full" ? "full" : "beside";
  const needs = useNeeds();
  const set = (key: string, value: string) => {
    const next = new URLSearchParams(search);
    next.set(key, value);
    setSearch(next, { replace: true });
  };
  const src = (view?: Width) => {
    const params = new URLSearchParams({ bare: "", needs });
    if (view) params.set("view", view);
    return `/dev/mocks/board-live/a?${params}`;
  };

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex flex-none flex-wrap items-center gap-x-4 gap-y-2 border-b border-line px-4 py-2 md:px-6">
        <div className="flex min-w-0 flex-1 flex-col">
          <span className="truncate text-body font-medium text-ink">
            A, Live panel: <span className="font-normal text-ink-2">Work&apos;s first view, Now.</span>
          </span>
          <span className="truncate text-caption text-muted">Simulated data. Borrows: Linear&apos;s project rings, Home&apos;s strip for what needs you, Vercel&apos;s activity sparklines.</span>
        </div>
        <Segmented label="Needs you" value={needs} onChange={(v) => set("needs", v)} options={NEEDS_MODES.map((m) => ({ value: m, label: NEEDS_LABEL[m] }))} />
        {frame === "desktop" && (
          <Segmented label="Width" value={width} onChange={(v) => set("width", v)} options={[{ value: "beside", label: "Beside Claude" }, { value: "full", label: "Full desktop" }]} />
        )}
        <Segmented label="Frame" value={frame} onChange={(v) => set("fit", v)} options={[{ value: "phone", label: "Phone" }, { value: "desktop", label: "Desktop" }]} />
      </div>
      <div className="min-h-0 flex-1 overflow-auto bg-sidebar p-4">
        {frame === "phone" ? (
          <div className="flex justify-center">
            <iframe title="Now on a phone" src={src()} style={{ width: PHONE.width, height: PHONE.height }} className={`${FRAME_CLASS} flex-none`} />
          </div>
        ) : width === "beside" ? (
          <div className="flex h-full justify-center gap-6">
            {BESIDE_WIDTHS.map((w) => (
              <div key={w} className="flex h-full max-h-[900px] flex-none flex-col items-center gap-1.5">
                <iframe title={`Now beside Claude, ${w} wide`} src={src("beside")} style={{ width: w }} className={`${FRAME_CLASS} min-h-0 flex-1`} />
                <span className="h-4 text-caption text-muted">
                  <span className="font-mono">/glance</span> · {w} px, a bare page with no console chrome
                </span>
              </div>
            ))}
          </div>
        ) : (
          <Fit width={FULL.width} height={FULL.height}>
            <iframe title="Now on a full desktop" src={src("full")} style={{ width: FULL.width, height: FULL.height }} className={FRAME_CLASS} />
          </Fit>
        )}
      </div>
    </div>
  );
}
