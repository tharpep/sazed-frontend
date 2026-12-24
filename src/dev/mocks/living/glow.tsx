import type { CSSProperties } from "react";

import { cn } from "@/lib/utils";
import { mix, type DState } from "./display";

/** Sazed as a light: dim at rest, a ring while listening, a turning arc while thinking, a full
 * glow while speaking, a warm beacon when it has something to say, an ember at night. */
export function PresenceLight({ state, size }: { state: DState; size: number }) {
  const box: CSSProperties = { width: size, height: size };
  if (state === "night") {
    return (
      <div className="grid place-items-center" style={box}>
        <div className="rounded-full" style={{ width: size * 0.3, height: size * 0.3, background: "radial-gradient(circle, oklch(0.45 0.15 27 / 0.7), transparent 70%)" }} />
      </div>
    );
  }
  if (state === "first") {
    return (
      <div className="relative grid place-items-center" style={box}>
        <div className="absolute inset-[18%] animate-ping rounded-full border-2 border-warn opacity-40" style={{ animationDuration: "2.4s" }} />
        <div className="rounded-full" style={{ width: size * 0.62, height: size * 0.62, background: `radial-gradient(circle, ${mix("warn", 70)}, ${mix("warn", 12)} 60%, transparent 72%)` }} />
      </div>
    );
  }
  if (state === "listening") {
    return (
      <div className="grid place-items-center" style={box}>
        <div
          className="animate-pulse rounded-full border-2 border-primary"
          style={{ width: size * 0.7, height: size * 0.7, boxShadow: `0 0 0 ${size * 0.07}px ${mix("primary", 12)}, 0 0 0 ${size * 0.15}px ${mix("primary", 6)}`, background: mix("primary", 10) }}
        />
      </div>
    );
  }
  if (state === "thinking") {
    return (
      <div className="relative grid place-items-center" style={box}>
        <div
          className="absolute animate-spin rounded-full"
          style={{
            width: size * 0.7,
            height: size * 0.7,
            animationDuration: "2.8s",
            background: `conic-gradient(from 0deg, transparent 0deg, ${mix("primary", 85)} 120deg, transparent 240deg)`,
            mask: "radial-gradient(circle, transparent 62%, black 64%)",
          }}
        />
        <div className="rounded-full" style={{ width: size * 0.4, height: size * 0.4, background: `radial-gradient(circle, ${mix("primary", 30)}, transparent 70%)` }} />
      </div>
    );
  }
  if (state === "speaking") {
    return (
      <div className="grid place-items-center" style={box}>
        <div
          className="animate-pulse rounded-full"
          style={{ width: size * 0.78, height: size * 0.78, animationDuration: "1.2s", background: `radial-gradient(circle, ${mix("primary", 90)}, ${mix("primary", 35)} 45%, transparent 70%)` }}
        />
      </div>
    );
  }
  return (
    <div className="grid place-items-center" style={box}>
      <div className="rounded-full" style={{ width: size * 0.5, height: size * 0.5, background: `radial-gradient(circle, ${mix("primary", 35)}, transparent 70%)` }} />
    </div>
  );
}

const EDGE: Partial<Record<DState, { color: string; width: number; blur: number; pulse?: boolean }>> = {
  resting: { color: "primary", width: 1, blur: 10 },
  listening: { color: "primary", width: 2, blur: 28 },
  thinking: { color: "primary", width: 1, blur: 22, pulse: true },
  speaking: { color: "primary", width: 3, blur: 44 },
  first: { color: "warn", width: 2, blur: 32, pulse: true },
};

/** The hybrid's light: a glow around the whole screen edge, covering nothing. */
export function EdgeGlow({ state }: { state: DState }) {
  const edge = EDGE[state];
  if (!edge) return null;
  const strength = state === "resting" ? 25 : 80;
  return (
    <div
      aria-hidden="true"
      className={cn("pointer-events-none absolute inset-0 z-10 rounded-[inherit]", edge.pulse && "animate-pulse")}
      style={{ boxShadow: `inset 0 0 0 ${edge.width}px ${mix(edge.color, strength)}, inset 0 0 ${edge.blur}px ${edge.blur / 4}px ${mix(edge.color, strength / 2)}` }}
    />
  );
}
