import { Button } from "@/components/ui/button";
import { discardCapture, type PendingCapture } from "./captureQueue";

export function PendingCaptures({ items }: { items: PendingCapture[] }) {
  if (items.length === 0) return null;
  return (
    <section aria-label="Not sent yet" className="flex flex-col gap-2">
      <h2 className="text-meta font-medium text-ink">Not sent yet</h2>
      {items.map((pending) => (
        <article key={pending.id} className="flex flex-col gap-1.5 rounded-[10px] border border-dashed border-line bg-surface p-2.5">
          <p className="text-body line-clamp-4 break-words whitespace-pre-line text-ink">{pending.text}</p>
          {pending.problem ? (
            <div className="flex items-center justify-between gap-2">
              <p className="text-caption min-w-0 text-destructive">
                Couldn't send: {pending.problem}. It tries again when you're back online.
              </p>
              <Button variant="ghost" className="min-h-11 shrink-0 sm:min-h-0" onClick={() => discardCapture(pending.id)}>
                Discard
              </Button>
            </div>
          ) : (
            <p className="text-caption text-muted">Sending…</p>
          )}
        </article>
      ))}
    </section>
  );
}
