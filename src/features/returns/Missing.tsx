import { Note } from "@/components/system";
import { Button } from "@/components/ui/button";

import type { Half, ReturnsState } from "./useReturns";

const WHAT: Record<Half, string> = { notes: "the notes", routines: "your routines" };

export function Missing({ half, state }: { half: Half; state: ReturnsState }) {
  return (
    <div className="flex flex-col items-start gap-3">
      <Note tone="err" role="alert" className="w-full">
        Couldn't load {WHAT[half]}.
      </Note>
      <Button variant="outline" className="h-11 desk:h-8" disabled={state.busy} onClick={() => void state.load()}>
        Try again
      </Button>
    </div>
  );
}
