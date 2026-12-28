import { Ban, Check, Hand, Minus, PenLine } from "lucide-react";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

import { markerClass } from "./markerStyle";
import { progressText, STATUS_WORD, type ViewStop } from "./model";

const CURRENT = "outline-[1.5px] outline-offset-2 outline-ink";

function Glyph({ stop }: { stop: ViewStop }) {
  const { status, progress, by_hand } = stop.resolved;
  if (status === "done") return <Check className="size-3" strokeWidth={3} />;
  if (status === "needs_me") return <Hand className="size-3" strokeWidth={2.5} />;
  if (status === "blocked") return <Ban className="size-3" strokeWidth={2.5} />;
  if (status === "dropped") return <Minus className="size-3" strokeWidth={2.5} />;
  if (status === "next") return <i className="size-1.5 rounded-full bg-current" />;
  if (status === "in_flight") {
    const share = !by_hand && progress.total ? (progress.done + stop.view.going * 0.5) / progress.total : 0.5;
    return (
      <i
        className="size-3 rounded-full"
        style={{ background: `conic-gradient(currentColor ${Math.round(share * 360)}deg, transparent 0)` }}
      />
    );
  }
  return null;
}

export function StationMarker({ stop, className }: { stop: ViewStop; className?: string }) {
  const { status, by_hand: byHand } = stop.resolved;
  return (
    <span
      aria-hidden="true"
      className={cn(
        "relative grid size-[22px] shrink-0 place-items-center rounded-full border",
        markerClass(status, byHand),
        stop.view.current && CURRENT,
        className
      )}
    >
      <Glyph stop={stop} />
    </span>
  );
}

export function ProgressLine({ stop }: { stop: ViewStop }) {
  const { done, total } = stop.resolved.progress;
  const { going } = stop.view;
  if (stop.resolved.by_hand || !total) return null;
  return (
    <span aria-hidden="true" className="flex h-[3px] w-full overflow-hidden rounded-full bg-line">
      <i className="block h-full bg-ok" style={{ width: `${(done / total) * 100}%` }} />
      <i className="block h-full bg-primary/45" style={{ width: `${(going / total) * 100}%` }} />
    </span>
  );
}

function StopFacts({ stop }: { stop: ViewStop }) {
  const text = progressText(stop);
  return (
    <>
      <ProgressLine stop={stop} />
      <span className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-caption text-muted-foreground">
        {text && <span className="font-mono tabular-nums">{text}</span>}
        {stop.resolved.by_hand && (
          <span className="inline-flex items-center gap-1">
            <PenLine className="size-3" aria-hidden="true" />
            set by hand
          </span>
        )}
      </span>
    </>
  );
}

function Tags({ stop }: { stop: ViewStop }) {
  return (
    <>
      {stop.resolved.status === "needs_me" && (
        <span className="inline-flex items-center gap-1 rounded-sm bg-warn/15 px-1 text-caption font-medium text-warn">
          <Hand className="size-3" aria-hidden="true" />
          Needs you
        </span>
      )}
      {stop.view.current && <span className="rounded-sm bg-raised px-1 text-caption font-medium text-ink">Now</span>}
    </>
  );
}

function label(stop: ViewStop): string {
  const r = stop.resolved;
  return [stop.title, STATUS_WORD[r.status], progressText(stop), r.by_hand && "set by hand", stop.view.current && "now"]
    .filter(Boolean)
    .join(", ");
}

interface LineProps {
  stops: ViewStop[];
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
              <StationMarker stop={stop} className="bg-clip-padding" />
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
            <StationMarker stop={stop} />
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
