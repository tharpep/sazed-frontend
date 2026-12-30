import { Button, buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

import { SpeechMark } from "./SpeechMark";

const HEAD_CLASS = "h-11 min-w-11 gap-1.5 rounded-full px-2.5 text-meta font-normal desk:h-9";

function Face({ waits, count }: { waits: boolean; count: number }) {
  return (
    <>
      <SpeechMark waits={waits} className={cn(!waits && "fill-none")} />
      <span className="@max-[1100px]:hidden">Comments</span>
      <span className="min-w-[2ch] font-mono tabular-nums">{count > 0 && count}</span>
    </>
  );
}

export function CommentsButton({ waits, count, onClick }: { waits: boolean; count: number; onClick: () => void }) {
  return (
    <Button
      variant="ghost"
      aria-label={count ? `Comments, ${count} open${waits ? ", one waits for your answer" : ""}` : "Comments"}
      onClick={onClick}
      className={HEAD_CLASS}
    >
      <Face waits={waits} count={count} />
    </Button>
  );
}

export function CommentsRoom() {
  return (
    <span aria-hidden="true" className={cn(buttonVariants({ variant: "ghost" }), HEAD_CLASS, "invisible")}>
      <Face waits={false} count={0} />
    </span>
  );
}
