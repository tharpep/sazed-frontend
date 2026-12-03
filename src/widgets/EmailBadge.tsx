import type { EmailMessage } from "../api/display";
import { cn } from "@/lib/utils";

import { CardFrame, CardHeader, MoreLine, Num } from "./card/frame";

const ROWS = 2;

function senderName(sender: string): string {
  return sender.replace(/<[^>]+>/, "").trim() || sender;
}

/** Unread mail: the count, the newest two senders and subjects, then "+N more". */
export function EmailBadge({ count, messages = [] }: { count: number; messages?: EmailMessage[] }) {
  const shown = messages.slice(0, ROWS);
  const more = Math.max(count, messages.length) - shown.length;
  return (
    <CardFrame>
      <CardHeader right={count > 0 ? <><Num>{count}</Num> unread</> : undefined}>Mail</CardHeader>
      {shown.length === 0 ? (
        <div className="text-card-ink-3">{count > 0 ? `${count} unread` : "Inbox clear"}</div>
      ) : (
        shown.map((m, i) => (
          <div key={m.id} title={m.subject} className={cn("flex min-w-0 flex-col py-[5px]", i > 0 && "border-t border-card-line")}>
            <span className="truncate font-medium text-card-ink">{senderName(m.sender)}</span>
            <span className="truncate text-caption text-card-ink-3">{m.subject}</span>
          </div>
        ))
      )}
      {shown.length > 0 && more > 0 && <MoreLine>+{more} more</MoreLine>}
    </CardFrame>
  );
}
