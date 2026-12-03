import { cn } from "@/lib/utils";
import type { Phase } from "./useVoice";

export interface Glow {
  width: number;
  blur: number;
  pulse: boolean;
}

const GLOW: Record<Phase, Glow | null> = {
  idle: null,
  listening: { width: 2, blur: 28, pulse: false },
  thinking: { width: 1, blur: 22, pulse: true },
  speaking: { width: 3, blur: 44, pulse: false },
};

export function glowFor(phase: Phase): Glow | null {
  return GLOW[phase];
}

const mix = (pct: number) => `color-mix(in oklab, var(--color-primary) ${pct}%, transparent)`;

/** Sazed's light: a glow around the whole screen edge for listening, thinking and speaking, off at
 * rest. It covers nothing and takes no touches. */
export function EdgeGlow({ phase }: { phase: Phase }) {
  const glow = glowFor(phase);
  if (!glow) return null;
  return (
    <div
      aria-hidden="true"
      data-glow={phase}
      className={cn("pointer-events-none absolute inset-0 z-10 transition-shadow duration-500", glow.pulse && "motion-safe:animate-pulse")}
      style={{ boxShadow: `inset 0 0 0 ${glow.width}px ${mix(80)}, inset 0 0 ${glow.blur}px ${glow.blur / 4}px ${mix(40)}` }}
    />
  );
}
