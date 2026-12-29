import { useEffect, useState } from "react";
import { Bot, ChevronDown, Copy, Share } from "lucide-react";

import type { FullNote } from "@/api/notes";
import { buttonVariants } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { noteText } from "./document";
import { noteTitle } from "./links";
import { askSazed, canShare, copyText, shareText } from "./share";

const ITEM = "min-h-11 desk:min-h-0";

/** An opened note's Copy, Share (where the browser has a share menu) and Ask Sazed, in the sheet's footer. */
export function NoteShareMenu({ full, className, onAsked }: { full: FullNote; className: string; onAsked: () => void }) {
  const [status, setStatus] = useState<string | null>(null);
  const text = noteText({ ...full, body: full.text });

  useEffect(() => {
    if (status === null) return;
    const timer = setTimeout(() => setStatus(null), 2500);
    return () => clearTimeout(timer);
  }, [status]);

  function copy() {
    copyText(text).then(
      () => setStatus("Copied"),
      () => setStatus("Couldn't copy")
    );
  }

  function share() {
    shareText(noteTitle({ ...full, excerpt: full.text }), text).catch(() => setStatus("Couldn't share"));
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger className={buttonVariants({ variant: "outline", className })}>
        {status ?? "Share"}
        <ChevronDown aria-hidden="true" />
      </DropdownMenuTrigger>
      <DropdownMenuContent className="w-44">
        <DropdownMenuItem className={ITEM} onClick={copy}>
          <Copy /> Copy
        </DropdownMenuItem>
        {canShare() && (
          <DropdownMenuItem className={ITEM} onClick={share}>
            <Share /> Share…
          </DropdownMenuItem>
        )}
        <DropdownMenuItem
          className={ITEM}
          onClick={() => {
            onAsked();
            void askSazed(full.topic, text);
          }}
        >
          <Bot /> Ask Sazed
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
