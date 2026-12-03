import { Bot, Copy, Merge } from "lucide-react";

import { Button } from "@/components/ui/button";

interface Props {
  topic: string;
  count: number;
  onCopy: () => void;
  onAsk: () => void;
  onMerge: () => void;
  error: string | null;
}

const ACTION = "min-h-11 desk:min-h-0";

/** Above a topic's wall: the whole topic as one document, to copy, hand to Sazed or merge. */
export function TopicBar({ topic, count, onCopy, onAsk, onMerge, error }: Props) {
  return (
    <div className="flex flex-col gap-2 rounded-[12px] border border-line bg-surface p-3">
      <span className="text-meta text-ink-2">
        <strong className="font-medium text-ink">{topic}</strong> · {count} {count === 1 ? "note" : "notes"}
      </span>
      <div className="flex flex-wrap gap-2">
        <Button variant="secondary" className={ACTION} disabled={count === 0} onClick={onCopy}>
          <Copy /> Copy all
        </Button>
        <Button variant="secondary" className={ACTION} disabled={count === 0} onClick={onAsk}>
          <Bot /> Ask Sazed
        </Button>
        <Button variant="secondary" className={ACTION} disabled={count < 2} onClick={onMerge}>
          <Merge /> Merge all
        </Button>
      </div>
      {error && <span className="text-caption text-destructive">Couldn't load this topic's notes: {error}</span>}
    </div>
  );
}
