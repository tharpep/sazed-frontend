import { useState } from "react";
import { Bot, Copy, Share } from "lucide-react";

import { errorText } from "@/api/homelab";
import type { FullNote } from "@/api/notes";
import { Button } from "@/components/ui/button";
import { noteDocument } from "./document";
import { askSazed, canShare, copyText, shareText } from "./share";

const ACTION = "min-h-11 desk:min-h-0";

/** An opened note's Copy, Share (where the browser has a share menu) and Ask Sazed. */
export function NoteShareRow({ full, onAsked }: { full: FullNote; onAsked: () => void }) {
  const [status, setStatus] = useState<string | null>(null);
  const text = noteDocument(full.topic ?? full.title, [{ ...full, body: full.text }]);

  function copy() {
    copyText(text).then(
      () => setStatus("Copied"),
      (err) => setStatus(`Couldn't copy: ${errorText(err)}`)
    );
  }

  function share() {
    shareText(full.title, text).catch((err) => setStatus(`Couldn't share: ${errorText(err)}`));
  }

  return (
    <div className="flex flex-col gap-1 border-t border-line pt-3">
      <div className="flex flex-wrap gap-2">
        <Button variant="secondary" className={ACTION} onClick={copy}>
          <Copy /> Copy
        </Button>
        {canShare() && (
          <Button variant="secondary" className={ACTION} onClick={share}>
            <Share /> Share
          </Button>
        )}
        <Button
          variant="secondary"
          className={ACTION}
          onClick={() => {
            onAsked();
            askSazed(full.topic, text);
          }}
        >
          <Bot /> Ask Sazed
        </Button>
      </div>
      {status && <span className="text-caption text-muted">{status}</span>}
    </div>
  );
}
