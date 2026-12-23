import { useState, type FormEvent, type ReactNode } from "react";
import { Check, Plus, Trash2 } from "lucide-react";

import { SHEET_CLASS, SHEET_CLOSE_CLASS } from "@/components/shell/sheetClasses";
import { Segmented } from "@/components/system/Segmented";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectGroup, SelectItem, SelectLabel, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Sheet, SheetClose, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/utils";
import { SILENCE_WAIT_CHOICES, type useVoice, type VoiceOption } from "./useVoice";

/** A switch row; the whole row is the tap target, since the switch alone is under 44px. */
function Setting({ title, hint, children }: { title: string; hint: string; children: ReactNode }) {
  return (
    <label className="flex min-h-11 cursor-pointer items-center justify-between gap-3">
      <span className="flex min-w-0 flex-col">
        <span className="text-meta font-medium text-ink-2">{title}</span>
        <span className="text-caption text-muted-foreground">{hint}</span>
      </span>
      {children}
    </label>
  );
}

const ENGINE_GROUPS: { engine: VoiceOption["engine"]; label: string }[] = [
  { engine: "fish", label: "Your Fish Audio voices" },
  { engine: "kokoro", label: "Kokoro, on the homelab" },
  { engine: "browser", label: "This browser's voices" },
];

/** The Display's voice settings, in a side sheet when sideways and a bottom sheet upright. */
export function VoiceSheet({
  voice,
  open,
  onOpenChange,
  side,
}: {
  voice: ReturnType<typeof useVoice>;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  side: "right" | "bottom";
}) {
  const [name, setName] = useState("");
  const [refId, setRefId] = useState("");

  function add(e: FormEvent) {
    e.preventDefault();
    if (!name.trim() || !refId.trim()) return;
    voice.addCustomVoice(name, refId);
    setName("");
    setRefId("");
  }

  const items = voice.voices.map((v) => ({ value: v.voiceURI, label: v.name }));
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side={side}
        showCloseButton={false}
        className={cn(
          "gap-0 bg-bg text-body text-ink",
          side === "right" ? "border-line data-[side=right]:w-96 data-[side=right]:sm:max-w-none" : cn(SHEET_CLASS, "max-h-[calc(100%_-_72px)]")
        )}
      >
        <SheetHeader className={cn("flex-row items-center gap-2 border-b border-line py-1.5 pl-[18px]", side === "right" ? "pr-10" : "pr-1.5")}>
          <SheetTitle className="min-w-0 flex-1 truncate text-title text-ink">Voice settings</SheetTitle>
          <SheetClose className={SHEET_CLOSE_CLASS}>Close</SheetClose>
        </SheetHeader>
        <div
          className={cn(
            "flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto overscroll-contain pt-3.5 pb-[calc(14px+env(safe-area-inset-bottom))] pl-[18px]",
            side === "right" ? "pr-12" : "pr-[18px]"
          )}
        >
          <div className="flex flex-col gap-1.5">
            <span className="text-meta font-medium text-ink-2">Voice</span>
            <Select items={items} value={voice.voiceUri} onValueChange={(v) => v && voice.chooseVoice(v)}>
              <SelectTrigger aria-label="Voice" className="h-11 w-full data-[size=default]:h-11">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {ENGINE_GROUPS.map((g) => {
                  const voices = voice.voices.filter((v) => v.engine === g.engine);
                  if (!voices.length) return null;
                  return (
                    <SelectGroup key={g.engine}>
                      <SelectLabel>{g.label}</SelectLabel>
                      {voices.map((v) => (
                        <SelectItem key={v.voiceURI} value={v.voiceURI} className="min-h-11">
                          {v.name}
                        </SelectItem>
                      ))}
                    </SelectGroup>
                  );
                })}
              </SelectContent>
            </Select>
          </div>

          <Setting title="Speak answers" hint="Off shows answers as text only">
            <Switch aria-label="Speak answers" checked={!voice.muted} onCheckedChange={voice.toggleMute} />
          </Setting>
          <Setting title="Keep the mic on" hint="Listens for “Sazed” without a tap">
            <Switch aria-label="Keep the mic on" checked={voice.conversation} onCheckedChange={voice.toggleConversation} />
          </Setting>
          <Setting title="Voice interrupts" hint="Speaking over Sazed stops the answer">
            <Switch aria-label="Voice interrupts" checked={voice.interrupts} onCheckedChange={voice.toggleInterrupts} />
          </Setting>

          <div className="flex flex-col gap-2">
            <div className="flex flex-col">
              <span className="text-meta font-medium text-ink-2">Pause before answering</span>
              <span className="text-caption text-muted-foreground">Milliseconds of silence that end your turn; raise it if Sazed cuts you off</span>
            </div>
            <Segmented
              label="Pause before answering"
              options={SILENCE_WAIT_CHOICES.map((ms) => ({ value: String(ms), label: String(ms) }))}
              value={String(voice.silenceWaitMs)}
              onChange={(v) => voice.chooseSilenceWait(Number(v))}
            />
          </div>

          <div className="flex flex-col gap-2 border-t border-line pt-4">
            <div className="flex items-baseline justify-between gap-3">
              <span className="text-meta font-medium text-ink-2">Fish Audio voices</span>
              <span className="text-caption text-muted-foreground">Kept on this device</span>
            </div>
            {voice.customVoices.length === 0 ? (
              <p className="text-caption text-muted-foreground">None yet. Add one with its Fish Audio voice id.</p>
            ) : (
              voice.customVoices.map((cv) => {
                const uri = `fish:${cv.referenceId}`;
                const active = voice.voiceUri === uri;
                return (
                  <div key={cv.id} className={cn("flex items-center gap-2 rounded-lg border border-line bg-surface pl-1", active && "border-primary")}>
                    <Button variant="ghost" className="h-auto min-h-11 min-w-0 flex-1 flex-col items-start gap-0 px-2 py-1.5" onClick={() => voice.chooseVoice(uri)}>
                      <span className="flex max-w-full items-center gap-1.5 truncate text-body text-ink">
                        {cv.name}
                        {active && <Check className="size-4 shrink-0 text-primary" />}
                      </span>
                      <span className="max-w-full truncate font-mono text-caption font-normal text-muted-foreground">{cv.referenceId}</span>
                    </Button>
                    <Button variant="ghost" aria-label={`Delete ${cv.name}`} className="size-11 shrink-0 text-muted-foreground hover:text-err" onClick={() => voice.removeCustomVoice(cv.id)}>
                      <Trash2 className="size-4" />
                    </Button>
                  </div>
                );
              })
            )}
            <form onSubmit={add} className="flex flex-col gap-2">
              <Input placeholder="Name, such as Sazed calm" aria-label="Voice name" value={name} onChange={(e) => setName(e.target.value)} className="h-11" />
              <Input placeholder="Fish Audio voice id" aria-label="Fish Audio voice id" value={refId} onChange={(e) => setRefId(e.target.value)} className="h-11 font-mono" />
              <Button type="submit" variant="outline" className="h-11" disabled={!name.trim() || !refId.trim()}>
                <Plus className="size-4" />
                Add voice
              </Button>
            </form>
          </div>
        </div>
      </SheetContent>
    </Sheet>
  );
}
