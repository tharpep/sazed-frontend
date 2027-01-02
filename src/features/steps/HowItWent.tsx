import { useState } from "react";

import { Button } from "@/components/ui/button";

import { plural, type Trail } from "./model";
import { TrailLine, TrailMap } from "./Trail";

export function HowItWent({ run, took }: { run: Trail; took: string }) {
  const [open, setOpen] = useState(false);
  return (
    <section aria-label="How it went" className="flex flex-col gap-3 border-t border-line pt-3">
      <Button
        variant="ghost"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
        className="-mx-2 h-auto min-h-11 flex-col items-stretch gap-1.5 px-2 py-1.5 text-left font-normal"
      >
        <span className="flex items-baseline gap-2 text-meta">
          <span className="font-medium text-ink-2">How it went</span>
          <span className="text-muted-foreground">{[plural(run.steps.length, "step"), took].filter(Boolean).join(" in ")}</span>
          <span className="ml-auto text-primary">{open ? "Hide" : "Show"}</span>
        </span>
        <TrailLine run={run} quiet />
      </Button>
      {open && <TrailMap run={run} />}
    </section>
  );
}
