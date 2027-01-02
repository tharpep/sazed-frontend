import { useRef, useState, type RefObject } from "react";

import { Sheet, SheetClose, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { AddToList } from "@/features/lists/AddToList";
import { listOnScreen } from "@/features/lists/store";
import { CaptureBox } from "@/features/notes/CaptureBox";
import { cn } from "@/lib/utils";
import { SHEET_CLASS, SHEET_CLOSE_CLASS } from "./sheetClasses";

// The keyboard is up while this sheet is open, and iOS leaves a fixed bottom-0 sheet behind it; the
// visual viewport's bottom edge (useVisualViewportHeight's vars) is where the sheet belongs.
const ABOVE_KEYBOARD =
  "phone:data-[side=bottom]:bottom-[calc(100%-var(--app-offset-top,0px)-var(--app-height,100%))] phone:pb-[var(--keyboard-safe-bottom,env(safe-area-inset-bottom))]";

interface CaptureSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

function Body({ input, onDone }: { input: RefObject<HTMLTextAreaElement | null>; onDone: () => void }) {
  const [list, setList] = useState(listOnScreen);
  return (
    <>
      <SheetHeader className="flex-row items-center border-b border-line py-1.5 pr-1.5 pl-[18px]">
        <SheetTitle className="min-w-0 flex-1 truncate">{list ? `Add to ${list.name}` : "Capture"}</SheetTitle>
        <SheetClose className={SHEET_CLOSE_CLASS}>Close</SheetClose>
      </SheetHeader>
      <div className="px-4 pt-3 pb-4">
        {list ? <AddToList list={list.id} inputRef={input} onAdded={onDone} onNote={() => setList(null)} /> : <CaptureBox inputRef={input} onSaved={onDone} />}
      </div>
    </>
  );
}

export function CaptureSheet({ open, onOpenChange }: CaptureSheetProps) {
  const input = useRef<HTMLTextAreaElement>(null);
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="bottom" showCloseButton={false} initialFocus={input} className={cn(SHEET_CLASS, ABOVE_KEYBOARD)}>
        <Body input={input} onDone={() => onOpenChange(false)} />
      </SheetContent>
    </Sheet>
  );
}
