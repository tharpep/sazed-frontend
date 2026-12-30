import { cn } from "@/lib/utils";

export function Dot({ said, className }: { said?: boolean; className?: string }) {
  return (
    <span className={cn("block size-3 shrink-0 rounded-full border-2 border-bg bg-ink", className)}>
      {said && <span className="sr-only">Moved since your last visit</span>}
    </span>
  );
}
