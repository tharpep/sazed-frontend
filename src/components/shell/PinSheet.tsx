import { useLayoutEffect, useRef, type MouseEvent, type ReactNode } from "react";
import { Check } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Sheet, SheetClose, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { cn } from "@/lib/utils";
import { useUiStore } from "@/store/uiStore";
import { hubDef } from "./hubMeta";
import { NO_PIN, PINNABLE } from "./pinnedView";
import { SHEET_CLASS, SHEET_CLOSE_CLASS, SHEET_ROW_CLASS } from "./sheetClasses";

interface PinSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

function PinRow({ icon, title, hint, current, onClick }: { icon?: ReactNode; title: string; hint?: string; current: boolean; onClick: (e: MouseEvent) => void }) {
  return (
    <Button
      variant="ghost"
      onClick={onClick}
      aria-current={current ? "true" : undefined}
      className={cn(
        SHEET_ROW_CLASS,
        "h-auto justify-start font-normal whitespace-normal aria-[current=true]:bg-raised",
        icon ? "grid-cols-[28px_minmax(0,1fr)_20px]" : "grid-cols-[minmax(0,1fr)_20px] pl-3"
      )}
    >
      {icon && <span className="grid justify-items-center text-ink-2 [&_svg]:size-5">{icon}</span>}
      <span className="min-w-0">
        <span className="block font-medium text-ink">{title}</span>
        {hint && <span className="block truncate text-caption text-muted">{hint}</span>}
      </span>
      {current ? <Check className="size-4 text-ink" aria-hidden="true" /> : <span />}
    </Button>
  );
}

/** Picks the view the phone's hub bar pins between Apps and More, or nothing. */
export function PinSheet({ open, onOpenChange }: PinSheetProps) {
  const pin = useUiStore((s) => s.pin);
  const setPin = useUiStore((s) => s.setPin);
  // A long press on More opens this sheet while the finger is still down, and the release lands on
  // the sheet's bottom rows: depending on the browser its click picks the row under the finger or
  // reads as an outside press. Until a new press starts, pointer clicks and outside presses are
  // ignored; keyboard clicks (detail 0) and Escape still work.
  const pressed = useRef(false);
  useLayoutEffect(() => {
    if (!open) return;
    pressed.current = false;
    const arm = () => {
      pressed.current = true;
    };
    document.addEventListener("pointerdown", arm, true);
    return () => document.removeEventListener("pointerdown", arm, true);
  }, [open]);

  function choose(key: string, e: MouseEvent) {
    if (e.detail > 0 && !pressed.current) return;
    setPin(key);
    onOpenChange(false);
  }

  return (
    <Sheet
      open={open}
      onOpenChange={(next, details) => {
        if (!next && details.reason === "outside-press" && !pressed.current) return;
        onOpenChange(next);
      }}
    >
      <SheetContent side="bottom" showCloseButton={false} className={SHEET_CLASS}>
        <SheetHeader className="flex-row items-center border-b border-line py-1.5 pr-1.5 pl-[18px]">
          <SheetTitle className="flex-1">Pin to bar</SheetTitle>
          <SheetClose className={SHEET_CLOSE_CLASS}>Close</SheetClose>
        </SheetHeader>
        <div className="flex flex-col gap-0.5 overflow-y-auto px-2.5 pt-1 pb-3.5">
          <SheetDescription className="px-1.5 pb-1 text-meta text-ink-2">
            The pinned view gets its own slot in the bar, one tap away.
          </SheetDescription>
          {PINNABLE.map((p) => (
            <PinRow
              key={p.key}
              icon={<p.icon aria-hidden="true" />}
              title={p.label}
              hint={hubDef(p.hub).label}
              current={pin?.key === p.key}
              onClick={(e) => choose(p.key, e)}
            />
          ))}
          <PinRow title="Nothing pinned" current={pin === null} onClick={(e) => choose(NO_PIN, e)} />
        </div>
      </SheetContent>
    </Sheet>
  );
}
