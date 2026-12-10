import { Ban, Check, Hand, MessageCircleQuestion, Minus, PenLine } from "lucide-react";
import { useSearchParams } from "react-router-dom";

import { Button } from "@/components/ui/button";
import type { Workstream } from "@/api/projects";
import { cn } from "@/lib/utils";
import { StepSquare } from "@/widgets/stepTrack";

import { progressText, STATUS_WORD, type MapStop, type StopStatus } from "./model";

const HATCH = "bg-[repeating-linear-gradient(135deg,color-mix(in_oklch,var(--color-err)_24%,transparent)_0_4px,transparent_4px_8px)]";
const CURRENT = "outline-[1.5px] outline-offset-2 outline-ink";

const FILLED: Record<StopStatus, string> = {
  done: "border-ok bg-ok text-surface",
  in_flight: "border-[1.5px] border-primary bg-surface text-primary",
  needs_me: "border-warn bg-warn text-surface",
  blocked: cn("border-err/60 text-err", HATCH),
  next: "border-[1.5px] border-ink-2 bg-surface text-ink-2",
  planned: "border-line bg-surface text-muted",
  dropped: "border-dashed border-line bg-surface text-muted opacity-60",
};

const HOLLOW: Record<StopStatus, string> = {
  done: "border-ok text-ok",
  in_flight: "border-primary text-primary",
  needs_me: "border-warn text-warn",
  blocked: "border-err text-err",
  next: "border-ink-2 text-ink-2",
  planned: "border-muted text-muted",
  dropped: "border-line text-muted opacity-60",
};

function Glyph({ stop }: { stop: MapStop }) {
  const { status, progress, byHand } = stop.resolved;
  if (status === "done") return <Check className="size-3" strokeWidth={3} />;
  if (status === "needs_me") return <Hand className="size-3" strokeWidth={2.5} />;
  if (status === "blocked") return <Ban className="size-3" strokeWidth={2.5} />;
  if (status === "dropped") return <Minus className="size-3" strokeWidth={2.5} />;
  if (status === "next") return <i className="size-1.5 rounded-full bg-current" />;
  if (status === "in_flight") {
    const share = !byHand && progress.total ? (progress.done + progress.going * 0.5) / progress.total : 0.5;
    return (
      <i
        className="size-3 rounded-full"
        style={{ background: `conic-gradient(currentColor ${Math.round(share * 360)}deg, transparent 0)` }}
      />
    );
  }
  return null;
}

function asStep(stop: MapStop): Workstream {
  const { status, progress } = stop.resolved;
  return {
    id: stop.id,
    title: stop.title,
    summary: stop.sub ?? "",
    position: 0,
    state: "open",
    status,
    depends_on: [],
    progress: { done: progress.done, in_flight: progress.going, needs_me: 0, next: 0, total: progress.total },
    bar: { done: 0, in_flight: 0, needs_me: 0, next: 0 },
  };
}

export function useMarkerStyle(): "icon" | "square" {
  const [search] = useSearchParams();
  return search.get("marker") === "square" ? "square" : "icon";
}

export function StationMarker({ stop, number, className }: { stop: MapStop; number: number; className?: string }) {
  const style = useMarkerStyle();
  const { status, byHand, current } = stop.resolved;
  if (style === "square") {
    return (
      <StepSquare
        step={asStep(stop)}
        number={number}
        current={current}
        className={cn("size-[22px] shrink-0", byHand && "border-dashed bg-surface", className)}
      />
    );
  }
  return (
    <span
      aria-hidden="true"
      className={cn(
        "relative grid size-[22px] shrink-0 place-items-center rounded-full border",
        byHand ? cn("border-[1.5px] border-dashed bg-surface", HOLLOW[status]) : FILLED[status],
        current && CURRENT,
        className
      )}
    >
      <Glyph stop={stop} />
    </span>
  );
}

export function ProgressLine({ stop }: { stop: MapStop }) {
  const { done, going, total } = stop.resolved.progress;
  if (stop.resolved.byHand || !total) return null;
  return (
    <span aria-hidden="true" className="flex h-[3px] w-full overflow-hidden rounded-full bg-line">
      <i className="block h-full bg-ok" style={{ width: `${(done / total) * 100}%` }} />
      <i className="block h-full bg-primary/45" style={{ width: `${(going / total) * 100}%` }} />
    </span>
  );
}

function StopFacts({ stop }: { stop: MapStop }) {
  const text = progressText(stop.resolved);
  return (
    <>
      <ProgressLine stop={stop} />
      <span className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-caption text-muted">
        {text && <span className="font-mono tabular-nums">{text}</span>}
        {stop.resolved.byHand && (
          <span className="inline-flex items-center gap-1">
            <PenLine className="size-3" aria-hidden="true" />
            set by hand
          </span>
        )}
        {stop.ask && (
          <span className="inline-flex items-center gap-1 text-warn">
            <MessageCircleQuestion className="size-3" aria-hidden="true" />
            question
          </span>
        )}
      </span>
    </>
  );
}

function NowTag() {
  return <span className="rounded-sm bg-raised px-1 text-caption font-medium text-ink">Now</span>;
}

function NeedsTag() {
  return (
    <span className="inline-flex items-center gap-1 rounded-sm bg-warn/15 px-1 text-caption font-medium text-warn">
      <Hand className="size-3" aria-hidden="true" />
      Needs you
    </span>
  );
}

function Tags({ stop }: { stop: MapStop }) {
  return (
    <>
      {stop.resolved.status === "needs_me" && <NeedsTag />}
      {stop.resolved.current && <NowTag />}
    </>
  );
}

function label(stop: MapStop): string {
  const r = stop.resolved;
  return [stop.title, STATUS_WORD[r.status], progressText(r), r.byHand && "set by hand", r.current && "now"]
    .filter(Boolean)
    .join(", ");
}

interface LineProps {
  stops: MapStop[];
  selected: string | null;
  onOpen: (id: string) => void;
}

export function StationRow({ stops, selected, onOpen }: LineProps) {
  return (
    <ol className="grid grid-cols-[repeat(auto-fill,minmax(10.5rem,1fr))] gap-y-3">
      {stops.map((stop, i) => (
        <li key={stop.id} className="relative min-w-0">
          <span
            aria-hidden="true"
            className={cn(
              "absolute top-[21px] h-px bg-line",
              i === 0 ? "left-[19px]" : "left-0",
              i === stops.length - 1 ? "w-[19px]" : "right-0"
            )}
          />
          <Button
            variant="ghost"
            aria-label={label(stop)}
            aria-pressed={selected === stop.id}
            onClick={() => onOpen(stop.id)}
            className={cn(
              "relative h-auto w-full flex-col items-stretch gap-1.5 rounded-lg px-2 py-2.5 text-left font-normal whitespace-normal",
              selected === stop.id && "bg-raised"
            )}
          >
            <span className="flex items-center gap-2">
              <StationMarker stop={stop} number={i + 1} className="bg-clip-padding" />
              <Tags stop={stop} />
            </span>
            <span className="line-clamp-2 text-body font-medium text-ink [overflow-wrap:anywhere]">{stop.title}</span>
            {stop.sub && <span className="line-clamp-2 text-caption text-ink-2 [overflow-wrap:anywhere]">{stop.sub}</span>}
            <StopFacts stop={stop} />
          </Button>
        </li>
      ))}
    </ol>
  );
}

export function StationColumn({ stops, selected, onOpen }: LineProps) {
  return (
    <ol className="flex flex-col">
      {stops.map((stop, i) => (
        <li key={stop.id} className="relative">
          <span
            aria-hidden="true"
            className={cn(
              "absolute left-[19px] w-px bg-line",
              i === 0 ? "top-[23px]" : "top-0",
              i === stops.length - 1 ? "h-[23px]" : "bottom-0"
            )}
          />
          <Button
            variant="ghost"
            aria-label={label(stop)}
            aria-pressed={selected === stop.id}
            onClick={() => onOpen(stop.id)}
            className={cn(
              "relative grid h-auto min-h-11 w-full grid-cols-[22px_minmax(0,1fr)] items-start gap-x-3 rounded-lg px-2 py-3 text-left font-normal whitespace-normal",
              selected === stop.id && "bg-raised"
            )}
          >
            <StationMarker stop={stop} number={i + 1} />
            <span className="flex min-w-0 flex-col gap-1">
              <span className="flex items-start justify-between gap-2">
                <span className="text-body font-medium text-ink [overflow-wrap:anywhere]">{stop.title}</span>
                <span className="flex shrink-0 items-center gap-1">
                  <Tags stop={stop} />
                </span>
              </span>
              {stop.sub && <span className="text-caption text-ink-2 [overflow-wrap:anywhere]">{stop.sub}</span>}
              <StopFacts stop={stop} />
            </span>
          </Button>
        </li>
      ))}
    </ol>
  );
}

const KEY: StopStatus[] = ["done", "in_flight", "needs_me", "blocked", "next", "planned", "dropped"];

function keyStop(status: StopStatus, byHand = false, current = false): MapStop {
  return {
    id: `key-${status}`,
    lane: "",
    title: STATUS_WORD[status],
    resolved: { status, progress: { done: 1, going: 0, total: 2 }, current, byHand, noCards: false },
  };
}

export function MapKey() {
  return (
    <ul aria-label="Key" className="flex flex-wrap items-center gap-x-4 gap-y-2 text-caption text-muted">
      {KEY.map((s, i) => (
        <li key={s} className="inline-flex items-center gap-1.5">
          <StationMarker stop={keyStop(s)} number={i + 1} className="size-4 [&_svg]:size-2.5" />
          {STATUS_WORD[s]}
        </li>
      ))}
      <li className="inline-flex items-center gap-1.5">
        <StationMarker stop={keyStop("done", true)} number={1} className="size-4 [&_svg]:size-2.5" />
        Dashed: set by hand
      </li>
      <li className="inline-flex items-center gap-1.5">
        <StationMarker stop={keyStop("planned", false, true)} number={1} className="size-4" />
        Ringed: now
      </li>
    </ul>
  );
}
