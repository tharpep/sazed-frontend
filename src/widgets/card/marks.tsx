import { useEffect, useLayoutEffect, useRef, useState, type ReactNode, type Ref, type RefObject } from "react";

import { cn } from "@/lib/utils";

export type Tone = "ok" | "warn" | "err" | "info";

export const TONE_TEXT: Record<Tone, string> = {
  ok: "text-card-ok",
  warn: "text-card-warn",
  err: "text-card-err",
  info: "text-card-info",
};

const TONE_FILL: Record<Tone, string> = {
  ok: "bg-card-ok-fill",
  warn: "bg-card-warn-fill",
  err: "bg-card-err-fill",
  info: "bg-card-info-fill",
};

const TONE_PILL: Record<Tone, string> = {
  ok: "border-transparent bg-card-ok-tint text-card-ok-on-tint",
  warn: "border-transparent bg-card-warn-tint text-card-warn-on-tint",
  err: "border-transparent bg-card-err-tint text-card-err-on-tint",
  info: "border-transparent bg-card-info-tint text-card-info-on-tint",
};

/** A short state word; with no tone it is outlined. */
export function Pill({ tone, children }: { tone?: Tone; children: ReactNode }) {
  return (
    <span
      className={cn(
        "rounded-full border px-[7px] py-px text-[11.5px] whitespace-nowrap",
        tone ? TONE_PILL[tone] : "border-card-line-2 text-card-ink-2"
      )}
    >
      {children}
    </span>
  );
}

export function Dot({ tone }: { tone: Tone }) {
  return <span aria-hidden="true" className={cn("inline-block size-2 flex-none rounded-full", TONE_FILL[tone])} />;
}

/** A 14px state square, named on hover and to assistive tech. */
export function Square({ tone, title }: { tone: Tone | "none"; title: string }) {
  return (
    <span
      role="img"
      title={title}
      aria-label={title}
      className={cn("inline-block size-3.5 flex-none rounded-[3px]", tone === "none" ? "border-[1.5px] border-dashed border-card-line-2" : TONE_FILL[tone])}
    />
  );
}

export type StepMark = "done" | "landing" | "flight" | "asking" | "blocked" | "planned" | "dropped" | "other";

const STEP_MARK_CLASS: Record<StepMark, string> = {
  done: "border border-transparent bg-card-ok-tint text-card-ok-on-tint",
  landing: "border-[1.5px] border-dashed border-card-ok-fill text-card-ok",
  flight: "border-[1.5px] border-card-info-fill text-card-info",
  asking: "border-[1.5px] border-card-warn-fill bg-card-warn-tint text-card-warn-on-tint",
  blocked:
    "border border-transparent bg-[repeating-linear-gradient(135deg,var(--color-card-err-tint)_0_4px,transparent_4px_8px)] text-card-err",
  planned: "border border-card-line text-card-ink-3",
  dropped: "border border-dashed border-card-line text-card-ink-3 opacity-60",
  other: "border border-card-line-2 text-card-ink-2",
};

/** A 26px numbered square for one step, or 14px and unnumbered when small; shape carries the state as well as colour. */
export function StepSquare({ mark, label, title, small = false }: { mark: StepMark; label: string; title: string; small?: boolean }) {
  return (
    <span
      role="img"
      title={title}
      aria-label={title}
      className={cn(
        "inline-grid flex-none place-items-center font-mono text-caption tabular-nums",
        small ? "size-3.5 rounded-[3px]" : "size-[26px] rounded-md",
        STEP_MARK_CLASS[mark]
      )}
    >
      {small ? null : label}
    </span>
  );
}

/** A row of squares that wraps. */
export function Squares({ children }: { children: ReactNode }) {
  return <span className="flex flex-wrap gap-[3px]">{children}</span>;
}

export type MeterTone = Tone | "mut";

const METER_FILL: Record<MeterTone, string> = { ...TONE_FILL, mut: "bg-card-ink-3/60" };

/** The H threshold: 90% or more is err, 75% or more is warn, else ok. */
export function meterTone(share: number): Tone {
  return share >= 0.9 ? "err" : share >= 0.75 ? "warn" : "ok";
}

/** One track with segments; each share is 0 to 1 of the track. */
export function StackedMeter({ parts, thick = false }: { parts: { share: number; tone: MeterTone }[]; thick?: boolean }) {
  return (
    <div className={cn("flex overflow-hidden bg-card-track", thick ? "h-2.5 rounded-sm" : "h-1.5 rounded-[3px]")}>
      {parts.map((part, i) => (
        <i
          key={i}
          className={cn("block h-full", METER_FILL[part.tone], i > 0 && "border-l-[1.5px] border-card-bg")}
          style={{ width: `${Math.max(0, Math.min(1, part.share)) * 100}%` }}
        />
      ))}
    </div>
  );
}

/** One fill on a track, coloured by the H threshold; a sliver shows even at 0. */
export function Meter({ share, thick = false }: { share: number; thick?: boolean }) {
  const p = Math.max(0, Math.min(1, share));
  return <StackedMeter thick={thick} parts={[{ share: Math.max(0.01, p), tone: meterTone(p) }]} />;
}

/** Whether a clamped box hides text. A web font that loads late reflows the text but keeps the box's height, so no resize fires; measure again then. */
function useClipped(text: RefObject<HTMLDivElement | null>, open: boolean, children: ReactNode, lines: number): boolean {
  const [clipped, setClipped] = useState(false);
  useLayoutEffect(() => {
    const el = text.current;
    if (!el || open) return;
    let live = true;
    const measure = () => {
      if (live) setClipped(el.scrollHeight > el.clientHeight + 1);
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    void document.fonts?.ready.then(measure);
    return () => {
      live = false;
      observer.disconnect();
    };
  }, [text, open, children, lines]);
  return clipped;
}

const CLAMP = { 3: "line-clamp-3", 6: "line-clamp-6" } as const;

/** The one thing that needs him, clamped to six (or three) lines with a toggle; onClampedChange says when the clamp hides text. */
export function Callout({
  children,
  sub,
  onClampedChange,
  onOpenChange,
  lines = 6,
}: {
  children: ReactNode;
  sub?: ReactNode;
  onClampedChange?: (clamped: boolean) => void;
  onOpenChange?: (open: boolean) => void;
  lines?: keyof typeof CLAMP;
}) {
  const text = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const clipped = useClipped(text, open, children, lines);

  useLayoutEffect(() => onClampedChange?.(clipped && !open), [clipped, open, onClampedChange]);
  useLayoutEffect(() => onOpenChange?.(open), [open, onOpenChange]);

  // The toggle moves between the bottom (collapsed) and the top (expanded), so focus follows it.
  const toggled = useRef(false);
  const button = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (toggled.current) button.current?.focus();
  }, [open]);

  const toggle = (clipped || open) && (
    <ShowToggle
      ref={button}
      open={open}
      onClick={() => {
        toggled.current = true;
        setOpen(!open);
      }}
      className="ml-auto text-[12px] text-card-warn"
    >
      {open ? "Show less" : "Show full question"}
    </ShowToggle>
  );

  return (
    <div className="mb-2 rounded-lg bg-card-warn-tint px-2.5 py-2">
      {open && <div className="mb-1 flex">{toggle}</div>}
      <div ref={text} className={cn("font-medium whitespace-pre-wrap [overflow-wrap:anywhere] text-card-warn", !open && CLAMP[lines])}>
        {children}
      </div>
      <div className="flex items-baseline gap-x-3 text-[12px]">
        {sub && <span className="line-clamp-2 min-w-0 flex-1 [overflow-wrap:anywhere] text-card-ink-2">{sub}</span>}
        {!open && toggle}
      </div>
    </div>
  );
}

/** The underlined text button that opens or closes a clamp, with a tap area taller than its line. */
function ShowToggle({
  open,
  onClick,
  className,
  children,
  ref,
}: {
  open: boolean;
  onClick: () => void;
  className?: string;
  children: ReactNode;
  ref?: Ref<HTMLButtonElement>;
}) {
  return (
    <button
      ref={ref}
      type="button"
      aria-expanded={open}
      onClick={onClick}
      className={cn(
        "relative flex-none cursor-pointer rounded border-0 bg-transparent p-0 font-medium underline underline-offset-2 after:absolute after:-inset-x-1 after:-inset-y-3.5 after:content-[''] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-card-info-fill",
        className
      )}
    >
      {children}
    </button>
  );
}

/** Text clamped to a few lines, with "Show full" under it only when the clamp hides some. */
export function ClampedText({ children, lines, className }: { children: ReactNode; lines: keyof typeof CLAMP; className?: string }) {
  const text = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const clipped = useClipped(text, open, children, lines);

  return (
    <div className={className}>
      <div ref={text} className={cn("whitespace-pre-wrap [overflow-wrap:anywhere]", !open && CLAMP[lines])}>
        {children}
      </div>
      {(clipped || open) && (
        <div className="mt-1 flex">
          <ShowToggle open={open} onClick={() => setOpen(!open)} className="text-caption text-card-info">
            {open ? "Show less" : "Show full"}
          </ShowToggle>
        </div>
      )}
    </div>
  );
}

export interface CardLink {
  label: string;
  href: string;
  /** Whether the href passed its allow-list (card/links.ts); a link that fails is plain text. */
  safe: boolean;
}

/** At most two link buttons at the bottom of a card, each a 44px target. */
export function CardActions({ links }: { links: CardLink[] }) {
  if (!links.length) return null;
  return (
    <div className="mt-2 flex flex-wrap items-center gap-2">
      {links.slice(0, 2).map((link) =>
        link.safe ? (
          <a
            key={link.label}
            href={link.href}
            target="_blank"
            rel="noreferrer"
            className="inline-flex min-h-11 items-center justify-center rounded-lg border border-card-line-2 px-3.5 text-[14px] font-medium text-card-ink no-underline hover:bg-card-track focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-card-info-fill"
          >
            {link.label}
          </a>
        ) : (
          <span key={link.label} className="text-[12px] text-card-ink-3">
            {link.label} (link not shown)
          </span>
        )
      )}
    </div>
  );
}
