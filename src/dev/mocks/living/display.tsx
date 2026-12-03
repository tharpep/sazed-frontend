import { useEffect, useState, type CSSProperties, type ReactNode } from "react";
import { useSearchParams } from "react-router-dom";
import { Keyboard, Loader2, Mic, Square } from "lucide-react";

import { Note, Segmented } from "@/components/system";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { NIGHT } from "./data";

export const STATES = ["resting", "listening", "thinking", "speaking", "first", "night"] as const;
export type DState = (typeof STATES)[number] | "today";
export type Orient = "portrait" | "landscape";

const STATE_LABEL: Record<DState, string> = {
  resting: "Resting",
  listening: "Listening",
  thinking: "Thinking",
  speaking: "Speaking",
  first: "Speaks first",
  night: "Night",
  today: "Swiped to today",
};

export const KIOSK: Record<Orient, { width: number; height: number }> = {
  portrait: { width: 412, height: 869 },
  landscape: { width: 869, height: 412 },
};

// DESIGN.md section 7: the Display's distance scale (14 labels, 18 rows, 20 answers, 22 far lines).
export const T: Record<"label" | "row" | "answer" | "far", CSSProperties> = {
  label: { fontSize: 14, lineHeight: "20px" },
  row: { fontSize: 18, lineHeight: "26px" },
  answer: { fontSize: 20, lineHeight: "29px" },
  far: { fontSize: 22, lineHeight: "30px" },
};

export const mix = (token: string, pct: number) => `color-mix(in oklab, var(--color-${token}) ${pct}%, transparent)`;

export function Clock({ text, px, className }: { text: string; px: number; className?: string }) {
  return (
    <div className={cn("font-extralight leading-[0.9] tracking-[-0.04em] tabular-nums", className)} style={{ fontSize: px }}>
      {text}
    </div>
  );
}

const WAVE = [10, 18, 12, 16, 8];

export function Wave({ tone = "primary" }: { tone?: "primary" | "warn" }) {
  return (
    <span className="inline-flex h-[18px] items-center gap-[3px]" aria-hidden="true">
      {WAVE.map((px, i) => (
        <i
          key={i}
          className={cn("block w-[3px] animate-pulse rounded-sm", tone === "warn" ? "bg-warn" : "bg-primary")}
          style={{ height: px, animationDelay: `${i * 150}ms` }}
        />
      ))}
    </span>
  );
}

// Sideways the camera cutout and rounded corners sit on the short edges, so content keeps 48px clear.
export const SIDE = "px-12";

/** One side of the conversation: who, then the words, at the Display's answer size (`big`: the far size). */
export function Turn({ who, children, dim, live, small, big }: { who: ReactNode; children: ReactNode; dim?: boolean; live?: boolean; small?: boolean; big?: boolean }) {
  return (
    <div className={cn("min-w-0", dim && "opacity-60")}>
      <div className="text-muted" style={T.label}>
        {who}
      </div>
      <p className={cn("mt-0.5 text-ink", live && "text-ink-2")} style={small ? T.row : big ? T.far : T.answer}>
        {children}
        {live && <span className="ml-1 inline-block h-[1em] w-[2px] animate-pulse bg-primary align-[-0.15em]" />}
      </p>
    </div>
  );
}

export function OutDivider({ label = "While you were out" }: { label?: string }) {
  return (
    <div className="flex items-center gap-3 text-warn" style={T.label}>
      <i className="h-px flex-1 bg-warn/40" />
      {label}
      <i className="h-px flex-1 bg-warn/40" />
    </div>
  );
}

/** Older turns fade out at the top edge; the thread scrolls up from the newest turn. */
export function ThreadColumn({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div
      data-thread
      className={cn("flex min-h-0 flex-1 flex-col justify-end gap-5 overflow-hidden", className)}
      style={{ maskImage: "linear-gradient(to bottom, transparent, black 64px)" }}
    >
      {children}
    </div>
  );
}

/** The red night face: the clock and the first thing tomorrow, plus what a mockup adds under it. */
export function NightFace({ orient, children }: { orient: Orient; children?: ReactNode }) {
  return (
    <div className="flex h-full flex-col items-start justify-center px-[12%]">
      <Clock text={NIGHT.clock} px={orient === "portrait" ? 120 : 150} className="text-[oklch(0.43_0.15_27)]" />
      <div className="mt-4 text-[oklch(0.55_0.16_27)]" style={T.row}>
        {NIGHT.line}
      </div>
      {children}
    </div>
  );
}

export function NightUnread() {
  return (
    <div className="mt-3 flex items-center gap-2 text-[oklch(0.55_0.16_27)]" style={T.label}>
      <i className="size-2 rounded-full bg-[oklch(0.55_0.16_27)]" aria-hidden="true" />1 new from Sazed
    </div>
  );
}

function useViewportOrient(): Orient {
  const read = () => (window.innerWidth > window.innerHeight ? "landscape" : "portrait");
  const [orient, setOrient] = useState<Orient>(read);
  useEffect(() => {
    const on = () => setOrient(read());
    window.addEventListener("resize", on);
    return () => window.removeEventListener("resize", on);
  }, []);
  return orient;
}

export type Palette = "kiosk" | "console";

/** `kiosk`: today's Display, dark on pure black. `console`: the console's own theme tokens, light or dark. */
function Screen({ palette, children }: { palette: Palette; children: ReactNode }) {
  return (
    <div className={cn("relative h-full w-full select-none overflow-hidden font-sans text-ink", palette === "kiosk" ? "dark bg-black" : "bg-bg")}>
      {children}
    </div>
  );
}

interface DisplayMockProps {
  title: string;
  about: string;
  extraStates?: DState[];
  palette?: Palette;
  face: (state: DState, orient: Orient) => ReactNode;
}

/** A Display mockup: the face alone under `?bare` (sized by the window), otherwise a state and
 * orientation switcher over the face at the Pixel 4 XL's size. */
export function DisplayMock({ title, about, extraStates = [], palette = "kiosk", face }: DisplayMockProps) {
  const [search, setSearch] = useSearchParams();
  const viewport = useViewportOrient();
  const states: DState[] = [...STATES, ...extraStates];
  const state = (states as string[]).includes(search.get("state") ?? "") ? (search.get("state") as DState) : "resting";
  const set = (key: string, value: string) => {
    const next = new URLSearchParams(search);
    next.set(key, value);
    setSearch(next, { replace: true });
  };

  if (search.has("bare")) return <Screen palette={palette}>{face(state, viewport)}</Screen>;

  const orient: Orient = search.get("orient") === "portrait" ? "portrait" : "landscape";
  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-line px-4 py-2 md:px-8">
        <span className="text-body font-medium text-ink">{title}</span>
        <Segmented label="State" value={state} onChange={(v) => set("state", v)} options={states.map((s) => ({ value: s, label: STATE_LABEL[s] }))} />
        <Segmented
          label="Orientation"
          value={orient}
          onChange={(v) => set("orient", v)}
          options={[
            { value: "landscape", label: "Landscape 869 by 412" },
            { value: "portrait", label: "Portrait 412 by 869" },
          ]}
        />
        <Note className="basis-full">{about}</Note>
      </div>
      <div className="flex min-h-0 flex-1 items-start justify-center overflow-auto bg-sidebar p-4">
        <div className="flex-none overflow-hidden rounded-xl border border-line" style={KIOSK[orient]}>
          <Screen palette={palette}>{face(state, orient)}</Screen>
        </div>
      </div>
    </div>
  );
}

const BAR: Partial<Record<DState, string>> = {
  resting: "Tap to talk",
  today: "Tap to talk",
  listening: "Listening, tap to stop",
  thinking: "Thinking, tap to stop",
  speaking: "Say stop, or talk",
  first: "Answer out loud",
};

/** The talk control: one wide mic button, with Later beside it when Sazed spoke first. */
export function TalkBar({ state, palette = "kiosk" }: { state: DState; palette?: Palette }) {
  const fill = palette === "kiosk" ? "bg-black" : "bg-surface";
  const live = state === "listening" || state === "thinking" || state === "speaking";
  return (
    <div className="flex items-center gap-2.5">
      <Button
        variant="outline"
        className={cn(
          "h-14 min-w-0 flex-1 gap-2.5 rounded-full px-5 text-title font-normal text-ink-2",
          fill,
          live && "border-primary text-ink",
          state === "first" && "border-warn text-ink"
        )}
      >
        {state === "speaking" ? (
          <Square className="size-5 fill-current text-primary" />
        ) : state === "thinking" ? (
          <Loader2 className="size-6 animate-spin text-primary" />
        ) : (
          <Mic className={cn("size-6", state === "first" ? "text-warn" : "text-primary", state === "listening" && "animate-pulse")} />
        )}
        <span className="truncate">{BAR[state]}</span>
      </Button>
      {state === "first" ? (
        <Button variant="outline" className={cn("h-14 rounded-full px-5 text-title font-normal", fill)}>
          Later
        </Button>
      ) : (
        <Button variant="outline" aria-label="Type instead" className={cn("size-14 rounded-full", fill)}>
          <Keyboard className="size-5" />
        </Button>
      )}
    </div>
  );
}
