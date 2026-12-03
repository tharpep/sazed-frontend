import { Bot, Copy, Merge } from "lucide-react";

import { Button } from "@/components/ui/button";

interface Props {
  count: number;
  mergeable: boolean;
  onCopy: () => void;
  onAsk: () => void;
  onMerge: () => void;
  onDone: () => void;
}

const ACTION = "min-h-11 desk:min-h-0";

/** Floats over the wall while Select is on, clear of the phone's Capture button. */
export function SelectBar({ count, mergeable, onCopy, onAsk, onMerge, onDone }: Props) {
  return (
    <div className="absolute bottom-[calc(var(--view-strip-space,0px)+12px)] left-3 right-[calc(var(--capture-space,0px)+12px)] z-(--z-bar) mx-auto flex max-w-xl flex-wrap items-center gap-1 rounded-[12px] border border-line bg-surface p-2 pl-3 shadow-floating">
      <span className="text-meta flex-1 text-ink">{count} selected</span>
      <Button variant="ghost" className={ACTION} disabled={count === 0} onClick={onCopy}>
        <Copy /> Copy
      </Button>
      <Button variant="ghost" className={ACTION} disabled={count === 0} onClick={onAsk}>
        <Bot /> Ask Sazed
      </Button>
      <Button className={ACTION} disabled={!mergeable} onClick={onMerge}>
        <Merge /> Merge
      </Button>
      <Button variant="ghost" className={ACTION} onClick={onDone}>
        Done
      </Button>
    </div>
  );
}
