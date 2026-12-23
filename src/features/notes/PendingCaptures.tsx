import { ImageIcon } from "lucide-react";

import { Button } from "@/components/ui/button";
import { MISSING_IMAGE, REFUSED_IMAGE, discardCapture, type PendingCapture } from "./captureQueue";

export function PendingCaptures({ items }: { items: PendingCapture[] }) {
  if (items.length === 0) return null;
  return (
    <section aria-label="Not sent yet" className="flex flex-col gap-2">
      <h2 className="text-meta font-medium text-ink">Not sent yet</h2>
      {items.map((pending) => (
        <article key={pending.id} className="flex flex-col gap-1.5 rounded-[10px] border border-dashed border-line bg-surface p-2.5">
          {pending.text && (
            <p className="text-body line-clamp-4 break-words whitespace-pre-line text-ink">{pending.text}</p>
          )}
          {pending.images > 0 && (
            <p className="text-meta flex items-center gap-1.5 text-ink-2">
              <ImageIcon className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
              {pending.images === 1 ? "1 image" : `${pending.images} images`}
            </p>
          )}
          {pending.problem ? (
            <div className="flex items-center justify-between gap-2">
              <p className="text-caption min-w-0 text-destructive">
                Couldn't send: {pending.problem}.{" "}
                {pending.problem === MISSING_IMAGE || pending.problem === REFUSED_IMAGE ? "Discard it and add the image again." : "It tries again when you're back online."}
              </p>
              <Button variant="ghost" className="min-h-11 shrink-0 sm:min-h-0" onClick={() => discardCapture(pending.id)}>
                Discard
              </Button>
            </div>
          ) : (
            <p className="text-caption text-muted-foreground">Sending…</p>
          )}
        </article>
      ))}
    </section>
  );
}
