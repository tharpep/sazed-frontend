import { useState } from "react";
import { ChevronRight } from "lucide-react";

import { Button } from "@/components/ui/button";
import { PLACE_WORD, plural, type Step } from "@/features/steps/model";
import { TrailLine, TrailMap } from "@/features/steps/Trail";
import { cn } from "@/lib/utils";

const NAMES_SHOWN = 3;

function lookedIn(steps: Step[]): string {
  const places = [...new Set(steps.map((s) => s.place))];
  const names = [...places.filter((p) => p !== "other"), ...places.filter((p) => p === "other")].map((p) => PLACE_WORD[p].toLowerCase());
  const shown = names.slice(0, NAMES_SHOWN);
  const more = names.length - shown.length;
  if (more > 0) return `Used ${shown.join(", ")} and ${more} more`;
  if (places.length === 1 && places[0] === "other") return steps.length > 1 ? "Used tools" : "Used a tool";
  return `Used ${shown.length > 1 ? `${shown.slice(0, -1).join(", ")} and ${shown[shown.length - 1]}` : shown[0]}`;
}

function whatFailed(failed: Step[]): string {
  const [first] = failed;
  const what = failed.length > 1 ? `${failed.length} steps` : first.place === "other" ? "A tool" : PLACE_WORD[first.place];
  return [`${what} didn't work.`, failed.find((s) => s.note)?.note].filter(Boolean).join(" ");
}

export function ChatSteps({ steps, seconds = null }: { steps: Step[]; seconds?: number | null }) {
  const [open, setOpen] = useState(false);
  if (steps.length === 0) return null;
  const now = steps.find((s) => s.mark === "now");
  const failed = steps.filter((s) => s.mark === "failed");
  const run = { steps, state: now ? ("working" as const) : ("done" as const) };
  const facts = [steps.length > 1 && plural(steps.length, "step"), seconds !== null && `${seconds}s`].filter(Boolean).join(" · ");
  return (
    <div className="my-1.5 flex max-w-xl flex-col gap-2">
      <Button
        variant="ghost"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
        className="-mx-2 h-auto min-h-11 w-fit max-w-full shrink flex-wrap justify-start gap-x-2.5 gap-y-1 px-2 py-1 text-left text-meta font-normal whitespace-normal desk:min-h-7"
      >
        <TrailLine run={run} quiet={!now && steps.length > 1} />
        <span className={cn("min-w-0", now && "text-primary")}>
          {now ? now.words : lookedIn(steps)}
          {facts && !now && <span className="ml-2 text-caption text-muted-foreground tabular-nums">{facts}</span>}
          <ChevronRight aria-hidden="true" className={cn("mb-0.5 ml-1.5 inline size-3.5 text-muted-foreground transition-transform", open && "rotate-90")} />
        </span>
      </Button>
      {failed.length > 0 && !open && <p className="line-clamp-3 text-meta [overflow-wrap:anywhere] text-err">{whatFailed(failed)}</p>}
      {open && <TrailMap run={run} />}
    </div>
  );
}
