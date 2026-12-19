import { useEffect, useRef, useState, type ReactNode } from "react";
import { useSearchParams } from "react-router-dom";

import { Segmented } from "@/components/system";
import { DesktopChrome, PHONE, PhoneChrome, PhoneTitle, WORK_TABS } from "../work-fit/frame";
import { BoardPanel, LiveStatus } from "./parts";
import { useLiveBoard } from "./sim";

const noop = () => undefined;

export const BESIDE = { width: 420 };
export const FULL = { width: 1440, height: 900 };

type Frame = "phone" | "desktop";
type Width = "beside" | "full";

function useWaiting() {
  const [search] = useSearchParams();
  return search.get("waiting") !== "none";
}

export function PhoneBoard() {
  const live = useLiveBoard({ waiting: useWaiting() });
  return (
    <PhoneChrome
      header={
        <PhoneTitle title="Board">
          <LiveStatus agoS={live.agoS} />
        </PhoneTitle>
      }
      tabs={WORK_TABS}
      view="board"
      onView={noop}
    >
      <BoardPanel live={live} size="narrow" />
    </PhoneChrome>
  );
}

/** The panel alone in a column, as it runs beside a Claude window. */
export function BesideBoard() {
  const live = useLiveBoard({ waiting: useWaiting() });
  return (
    <div className="flex h-dvh flex-col overflow-hidden bg-bg text-ink">
      <header className="flex h-(--title-h) flex-none items-center justify-between gap-3 border-b border-line px-4">
        <h1 className="text-title font-semibold text-ink">Board</h1>
        <LiveStatus agoS={live.agoS} />
      </header>
      <div className="min-h-0 flex-1 overflow-y-auto">
        <BoardPanel live={live} size="narrow" />
      </div>
    </div>
  );
}

export function FullBoard() {
  const live = useLiveBoard({ waiting: useWaiting() });
  return (
    <div className="h-dvh overflow-hidden">
      <DesktopChrome tabs={WORK_TABS} view="board" onView={noop}>
        <div className="flex min-w-0 flex-1 flex-col overflow-y-auto">
          <div className="flex flex-none items-center justify-between gap-3 px-8 pt-4">
            <h2 className="text-title font-semibold text-ink">Board</h2>
            <LiveStatus agoS={live.agoS} />
          </div>
          <BoardPanel live={live} size="wide" />
        </div>
      </DesktopChrome>
    </div>
  );
}

/** Shrinks a fixed-size frame to the room it has, and says by how much. */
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
  const waiting = search.get("waiting") !== "none";
  const set = (key: string, value: string) => {
    const next = new URLSearchParams(search);
    next.set(key, value);
    setSearch(next, { replace: true });
  };
  const src = (view?: Width) => {
    const params = new URLSearchParams({ bare: "" });
    if (view) params.set("view", view);
    if (!waiting) params.set("waiting", "none");
    return `/dev/mocks/board-live/a?${params}`;
  };

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex flex-none flex-wrap items-center gap-x-4 gap-y-2 border-b border-line px-4 py-2 md:px-6">
        <div className="flex min-w-0 flex-1 flex-col">
          <span className="truncate text-body font-medium text-ink">
            A, Live panel: <span className="font-normal text-ink-2">what is running, where projects stand, the maps one tap away.</span>
          </span>
          <span className="truncate text-caption text-muted">Simulated data. Borrows: Linear's project rings, Home's strip for what needs you, Vercel's activity sparklines.</span>
        </div>
        <Segmented label="Needs you" value={waiting ? "one" : "none"} onChange={(v) => set("waiting", v === "none" ? "none" : "one")} options={[{ value: "one", label: "One waiting" }, { value: "none", label: "None" }]} />
        {frame === "desktop" && (
          <Segmented label="Width" value={width} onChange={(v) => set("width", v)} options={[{ value: "beside", label: "Beside Claude" }, { value: "full", label: "Full desktop" }]} />
        )}
        <Segmented label="Frame" value={frame} onChange={(v) => set("fit", v)} options={[{ value: "phone", label: "Phone" }, { value: "desktop", label: "Desktop" }]} />
      </div>
      <div className="min-h-0 flex-1 overflow-auto bg-sidebar p-4">
        {frame === "phone" ? (
          <div className="flex justify-center">
            <iframe title="Board panel on a phone" src={src()} style={{ width: PHONE.width, height: PHONE.height }} className={`${FRAME_CLASS} flex-none`} />
          </div>
        ) : width === "beside" ? (
          <div className="flex h-full justify-center">
            <iframe title="Board panel beside Claude" src={src("beside")} style={{ width: BESIDE.width }} className={`${FRAME_CLASS} h-full max-h-[900px] flex-none`} />
          </div>
        ) : (
          <Fit width={FULL.width} height={FULL.height}>
            <iframe title="Board panel on a full desktop" src={src("full")} style={{ width: FULL.width, height: FULL.height }} className={FRAME_CLASS} />
          </Fit>
        )}
      </div>
    </div>
  );
}
