import { useRef, useState, type KeyboardEvent, type RefObject } from "react";
import { Check, ChevronDown } from "lucide-react";

import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Textarea } from "@/components/ui/textarea";
import { useIsMobile } from "@/hooks/useIsMobile";
import { cn } from "@/lib/utils";

import type { Comment, Place, Reader } from "./comments";
import type { Say } from "./useSay";

const READER_LINE: Record<Reader, string> = {
  sazed: "Sazed reads it and answers here",
  claude: "Kept for the next Claude session",
};

const READER_CHOICE: Record<Reader, [string, string]> = {
  sazed: ["Sazed", "Reads it now and answers here"],
  claude: ["The next Claude session", "Finds it when it starts work on this project"],
};

function ReaderPicker({ reader, onPick }: { reader: Reader; onPick: (reader: Reader) => void }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={<Button variant="ghost" className="-ml-1 h-11 min-w-0 shrink gap-1 px-1 text-meta font-normal desk:h-8" />}
      >
        <span className="truncate">{READER_LINE[reader]}</span>
        <ChevronDown className="size-3.5" aria-hidden="true" />
        <span className="sr-only">, change who reads it</span>
      </DropdownMenuTrigger>
      <DropdownMenuContent side="top" className="w-72">
        {(["sazed", "claude"] as const).map((choice) => (
          <DropdownMenuItem key={choice} onClick={() => onPick(choice)} className="min-h-11 items-start gap-2 px-2 py-1.5">
            <Check className={cn("mt-0.5", choice !== reader && "invisible")} aria-hidden="true" />
            <span className="min-w-0">
              {READER_CHOICE[choice][0]}
              <span className="block text-caption text-muted-foreground">{READER_CHOICE[choice][1]}</span>
            </span>
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

const NAME_SHOWN = 20;
const short = (name: string) => (name.length > NAME_SHOWN ? `${name.slice(0, NAME_SHOWN).trimEnd()}…` : name);

interface SayFieldProps {
  say: Say;
  on: Place;
  field: RefObject<HTMLTextAreaElement | null>;
  answering: Comment | null;
  onStopAnswering: () => void;
  onSent: (id: string) => void;
}

export function SayField({ say, on, field, answering, onStopAnswering, onSent }: SayFieldProps) {
  const isMobile = useIsMobile();
  const text = say.draft(on);
  const [touched, setTouched] = useState(false);
  const [sending, setSending] = useState(false);
  const [failed, setFailed] = useState(false);
  const busy = useRef(false);
  const open = touched || !!text || !!answering;
  const ready = !!text.trim();

  async function send() {
    if (!ready || busy.current) return;
    busy.current = true;
    setSending(true);
    setFailed(false);
    try {
      if (answering) say.reply(answering.id, text.trim());
      const id = answering ? answering.id : await say.send(on, text.trim());
      say.setDraft(on, "");
      setTouched(false);
      field.current?.blur();
      onStopAnswering();
      onSent(id);
    } catch {
      setFailed(true);
    } finally {
      busy.current = false;
      setSending(false);
    }
  }

  function onKeyDown(e: KeyboardEvent) {
    if (e.key !== "Enter" || e.shiftKey || isMobile || e.nativeEvent.isComposing) return;
    e.preventDefault();
    void send();
  }

  const name = answering ? "Answer Sazed" : `Say something about ${on.name}`;
  return (
    <div className="flex w-full min-w-0 flex-col gap-1.5">
      {failed && (
        <p role="alert" className="text-meta text-err">
          Couldn't send it. Your words are still here.
        </p>
      )}
      {answering && (
        <p className="line-clamp-2 text-meta text-warn [overflow-wrap:anywhere]">{answering.answer}</p>
      )}
      <Textarea
        ref={field}
        rows={1}
        aria-label={name}
        placeholder={answering ? name : `Say something about ${short(on.name)}`}
        value={text}
        readOnly={sending}
        onFocus={() => setTouched(true)}
        onChange={(e) => say.setDraft(on, e.target.value)}
        onKeyDown={onKeyDown}
        className={cn("max-h-36 min-h-11 resize-none py-2.5 [overflow-wrap:anywhere] desk:min-h-10", sending && "text-ink-2")}
      />
      {open && (
        <div className="flex items-center justify-between gap-2">
          {answering ? (
            <Button variant="ghost" onClick={onStopAnswering} className="-ml-1 h-11 px-1 text-meta font-normal desk:h-8">
              Not now
            </Button>
          ) : (
            <ReaderPicker reader={say.reader} onPick={say.setReader} />
          )}
          <Button onClick={send} disabled={!ready || sending} className="h-11 px-4 desk:h-8 desk:px-3">
            {sending ? "Sending…" : failed ? "Try again" : "Send"}
          </Button>
        </div>
      )}
    </div>
  );
}
