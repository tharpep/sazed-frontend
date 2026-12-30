import { Note } from "@/components/system";
import { Button } from "@/components/ui/button";
import { ago } from "@/features/automations/format";
import { cn } from "@/lib/utils";

import { COLUMNS_CLASS } from "./columns";

export function ListSummary({ text, staleSince }: { text: string | null; staleSince: number | null }) {
  if (staleSince !== null)
    return (
      <p role="status" className="min-w-0 text-body text-warn">
        {Date.now() - staleSince < 60_000
          ? "Couldn't refresh a moment ago."
          : `Couldn't refresh. This is from ${ago(new Date(staleSince).toISOString())}.`}
      </p>
    );
  return <p className="min-h-5 min-w-0 text-body text-ink-2">{text}</p>;
}

export function ListLoading() {
  return (
    <div role="status" className="@container">
      <span className="sr-only">Loading your projects</span>
      <div aria-hidden="true" className="animate-pulse pt-10 motion-reduce:animate-none">
        {["w-32", "w-44", "w-28", "w-36"].map((width) => (
          <div
            key={width}
            className={cn("grid min-h-32 content-center gap-y-3 border-t border-line @min-[44rem]:min-h-16", COLUMNS_CLASS)}
          >
            <span className={cn("h-4 rounded bg-raised", width)} />
            <span className="h-3.5 w-4/5 rounded bg-raised" />
            <span className="h-3.5 w-3/5 rounded bg-raised" />
            <span className="h-12 rounded-[10px] bg-raised" />
          </div>
        ))}
      </div>
    </div>
  );
}

export function ListFailed({ onRetry }: { onRetry: () => void }) {
  return (
    <Note tone="err" role="alert" lead="Couldn't load your projects.">
      <Button variant="outline" className="mt-2 flex h-11 desk:h-7" onClick={onRetry}>
        Try again
      </Button>
    </Note>
  );
}
