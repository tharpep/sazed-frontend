import { cn } from "@/lib/utils";

import type { StopStatus } from "./model";

const HATCH = "bg-[repeating-linear-gradient(135deg,color-mix(in_oklch,var(--color-err)_24%,transparent)_0_4px,transparent_4px_8px)]";

const FILLED: Record<StopStatus, string> = {
  done: "border-ok bg-ok text-surface",
  in_flight: "border-[1.5px] border-primary bg-surface text-primary",
  needs_me: "border-warn bg-warn text-surface",
  blocked: cn("border-err/60 text-err", HATCH),
  next: "border-[1.5px] border-ink-2 bg-surface text-ink-2",
  planned: "border-line bg-surface text-muted-foreground",
  dropped: "border-dashed border-line bg-surface text-muted-foreground opacity-60",
};

const HOLLOW: Record<StopStatus, string> = {
  done: "border-ok text-ok",
  in_flight: "border-primary text-primary",
  needs_me: "border-warn text-warn",
  blocked: "border-err text-err",
  next: "border-ink-2 text-ink-2",
  planned: "border-muted-foreground text-muted-foreground",
  dropped: "border-line text-muted-foreground opacity-60",
};

export function markerClass(status: StopStatus, byHand: boolean): string {
  return byHand ? cn("border-[1.5px] border-dashed bg-surface", HOLLOW[status]) : FILLED[status];
}
