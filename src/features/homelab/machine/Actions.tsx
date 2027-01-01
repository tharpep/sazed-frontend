import { useState } from "react";
import { ExternalLink } from "lucide-react";

import { updateServiceState, type ServiceStateUpdate } from "@/api/homelab";
import { Button, buttonVariants } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";

import { confirmWords, MOVE_WORD, noPowerWords, powerOf, type Box, type Item, type Machine, type Power } from "./model";

const SIZE_CLASS = "h-11 px-4 desk:h-9";
const VERB: Record<Power, string> = { restart: "Restart", start: "Start" };
const CHOICE_CLASS = "min-h-11 px-2 desk:min-h-8";

function Alerts({ item, onSaved }: { item: Item; onSaved: () => void }) {
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);
  const save = async (body: ServiceStateUpdate) => {
    setSaving(true);
    setFailed(false);
    try {
      await updateServiceState(item.id, body);
      onSaved();
    } catch {
      setFailed(true);
    } finally {
      setSaving(false);
    }
  };
  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger disabled={saving || !item.settable} render={<Button variant="ghost" className="h-11 px-3 font-normal desk:h-9" />}>
          {saving ? "Saving…" : "Alerts"}
        </DropdownMenuTrigger>
        <DropdownMenuContent className="w-60">
          {item.state === "maintenance" ? (
            <DropdownMenuItem className={CHOICE_CLASS} onClick={() => void save({ maintenance_minutes: 0 })}>
              End maintenance
            </DropdownMenuItem>
          ) : (
            [15, 60].map((minutes) => (
              <DropdownMenuItem key={minutes} className={CHOICE_CLASS} onClick={() => void save({ maintenance_minutes: minutes })}>
                Maintenance for {minutes === 60 ? "1 hour" : `${minutes} minutes`}
              </DropdownMenuItem>
            ))
          )}
          <DropdownMenuItem className={CHOICE_CLASS} onClick={() => void save({ muted: !item.muted })}>
            {item.muted ? "Turn alerts back on" : "Mute its alerts"}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      {failed && (
        <p role="alert" className="w-full text-meta text-destructive">
          Couldn't save that. Try again.
        </p>
      )}
    </>
  );
}

function PowerButton({ machine, box, power, onPress }: { machine: Machine; box: Box; power: Power; onPress: (box: Box, power: Power) => void }) {
  const [asking, setAsking] = useState(false);
  const verb = VERB[power];
  const name = box.services.length > 1 ? ` ${box.name}` : "";
  return (
    <>
      <Button
        variant={box.state === "down" ? "default" : "outline"}
        disabled={!!box.move}
        className={cn(SIZE_CLASS, "max-w-full shrink")}
        onClick={() => setAsking(true)}
      >
        <span className="truncate">{box.move ? `${MOVE_WORD[box.move.power]}…` : `${verb}${name}`}</span>
      </Button>
      <Dialog open={asking} onOpenChange={setAsking}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="pr-8 leading-5 [overflow-wrap:anywhere]">
              {verb} {box.name}?
            </DialogTitle>
            {confirmWords(machine, box).map((line) => (
              <DialogDescription key={line} className="text-ink-2 [overflow-wrap:anywhere]">
                {line}
              </DialogDescription>
            ))}
          </DialogHeader>
          <DialogFooter>
            <Button
              variant="ghost"
              className={cn(SIZE_CLASS, "font-normal focus-visible:border-muted-foreground focus-visible:ring-0")}
              onClick={() => setAsking(false)}
            >
              Cancel
            </Button>
            <Button
              className={cn(SIZE_CLASS, "max-w-full shrink")}
              onClick={() => {
                setAsking(false);
                onPress(box, power);
              }}
            >
              <span className="truncate">
                {verb} {box.name}
              </span>
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

interface ActionsProps {
  machine: Machine;
  box: Box;
  item: Item | null;
  problem?: string;
  onPress: (box: Box, power: Power) => void;
  onSaved: () => void;
}

export function Actions({ machine, box, item, problem, onPress, onSaved }: ActionsProps) {
  const power = powerOf(box);
  const refused = noPowerWords(box);
  if (!power && !refused && !item) return null;
  return (
    <div className="flex flex-col gap-2">
      {problem && (
        <p role="alert" className="text-meta text-destructive [overflow-wrap:anywhere]">
          {problem}
        </p>
      )}
      {refused && <p className="text-meta text-ink-2">{refused}</p>}
      <div className="flex flex-wrap items-center gap-2">
        {power && <PowerButton machine={machine} box={box} power={power} onPress={onPress} />}
        {item?.openUrl && (
          <a href={item.openUrl} target="_blank" rel="noreferrer" className={cn(buttonVariants({ variant: "outline" }), SIZE_CLASS)}>
            Open
            <ExternalLink aria-hidden="true" />
          </a>
        )}
        {item && <Alerts item={item} onSaved={onSaved} />}
      </div>
    </div>
  );
}
