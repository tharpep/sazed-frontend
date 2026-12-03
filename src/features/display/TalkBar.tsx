import { useState, type FormEvent } from "react";
import { Keyboard, Loader2, Mic, SlidersHorizontal, Square, X } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { T } from "./scale";
import { talkLabel } from "./status";
import type { useVoice } from "./useVoice";
import { VoiceSheet } from "./VoiceSheet";

const ROUND = "size-14 rounded-full bg-surface text-ink-2";

/** The talk control: one wide mic button, then typing and the voice settings. Mute and
 * conversation mode live in the settings, since they are set once and rarely touched. */
export function TalkBar({ voice, sheetSide }: { voice: ReturnType<typeof useVoice>; sheetSide: "right" | "bottom" }) {
  const [typing, setTyping] = useState(false);
  const [text, setText] = useState("");
  const [settings, setSettings] = useState(false);
  const { phase } = voice;
  const live = phase !== "idle";

  function submit(e: FormEvent) {
    e.preventDefault();
    voice.ask(text);
    setText("");
    setTyping(false);
  }

  return (
    <>
      {typing ? (
        <form onSubmit={submit} className="flex items-center gap-2.5" data-talk="typing">
          <Input
            autoFocus
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => e.key === "Escape" && setTyping(false)}
            placeholder="Ask Sazed"
            aria-label="Ask Sazed"
            enterKeyHint="send"
            className="h-14 min-w-0 flex-1 rounded-full border-line bg-surface px-5 text-ink"
            style={T.row}
          />
          <Button type="button" variant="outline" aria-label="Stop typing" className={ROUND} onClick={() => setTyping(false)}>
            <X className="size-5" />
          </Button>
        </form>
      ) : (
        <div className="flex items-center gap-2.5" data-talk="voice">
          <Button
            variant="outline"
            onClick={voice.canListen || live ? voice.tapMic : () => setTyping(true)}
            className={cn("h-14 min-w-0 flex-1 gap-2.5 rounded-full bg-surface px-5 font-normal text-ink-2", live && "border-primary text-ink")}
            style={T.row}
          >
            {phase === "speaking" ? (
              <Square className="size-5 fill-current text-primary" />
            ) : phase === "thinking" ? (
              <Loader2 className="size-6 text-primary motion-safe:animate-spin" />
            ) : (
              <Mic className={cn("size-6 text-primary", phase === "listening" && "motion-safe:animate-pulse")} />
            )}
            <span className="truncate">{talkLabel(phase, voice.canListen)}</span>
          </Button>
          {!live && (
            <Button variant="outline" aria-label="Type instead" className={ROUND} onClick={() => setTyping(true)}>
              <Keyboard className="size-5" />
            </Button>
          )}
          <Button variant="outline" aria-label="Voice settings" className={ROUND} onClick={() => setSettings(true)}>
            <SlidersHorizontal className="size-5" />
          </Button>
        </div>
      )}
      <VoiceSheet voice={voice} open={settings} onOpenChange={setSettings} side={sheetSide} />
    </>
  );
}
