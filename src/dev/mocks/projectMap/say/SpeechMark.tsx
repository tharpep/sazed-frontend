import { MessageSquare } from "lucide-react";

import { cn } from "@/lib/utils";

export function SpeechMark({ waits, className }: { waits: boolean; className?: string }) {
  return (
    <MessageSquare
      aria-hidden="true"
      strokeWidth={2.25}
      className={cn("size-4", waits ? "fill-warn text-warn" : "fill-surface text-ink-2", className)}
    />
  );
}
