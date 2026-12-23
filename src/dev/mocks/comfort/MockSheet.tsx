import { useLayoutEffect, useRef, type ReactNode } from "react";
import { Dialog } from "@base-ui/react/dialog";
import { Check } from "lucide-react";

import { SHEET_CLOSE_CLASS, SHEET_ROW_CLASS } from "@/components/shell/sheetClasses";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface MockSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  /** The phone or desktop box the sheet stays inside; ui/sheet portals to <body> and covers the page. */
  container: HTMLElement | null;
  children: ReactNode;
}

// A long press opens a sheet while the finger is still down; the release would land on the
// backdrop and close it at once, so dismissals in the first moments are ignored.
const OPEN_GRACE_MS = 400;

/** The real phone sheet's look at the medium detent, kept inside the mock's frame. */
export function MockSheet({ open, onOpenChange, title, container, children }: MockSheetProps) {
  const openedAt = useRef(0);
  useLayoutEffect(() => {
    if (open) openedAt.current = performance.now();
  }, [open]);

  return (
    <Dialog.Root
      open={open}
      onOpenChange={(next) => {
        if (!next && performance.now() - openedAt.current < OPEN_GRACE_MS) return;
        onOpenChange(next);
      }}
    >
      <Dialog.Portal container={container}>
        <Dialog.Backdrop className="absolute inset-0 z-(--z-sheet) bg-black/20 transition-opacity duration-150 data-ending-style:opacity-0 data-starting-style:opacity-0" />
        <Dialog.Popup className="absolute inset-x-0 bottom-0 z-(--z-sheet) flex max-h-(--sheet-medium) flex-col rounded-t-2xl border-t border-line bg-surface pb-[env(safe-area-inset-bottom)] text-ink shadow-floating transition duration-200 ease-out data-ending-style:translate-y-10 data-ending-style:opacity-0 data-starting-style:translate-y-10 data-starting-style:opacity-0 sm:inset-x-auto sm:right-4 sm:bottom-4 sm:w-(--panel-w) sm:rounded-2xl sm:border">
          <div className="flex flex-none items-center border-b border-line py-1.5 pr-1.5 pl-[18px]">
            <Dialog.Title className="flex-1 text-title font-medium">{title}</Dialog.Title>
            <Dialog.Close render={<Button variant="ghost" className={cn(SHEET_CLOSE_CLASS, "h-auto font-normal")} />}>
              Close
            </Dialog.Close>
          </div>
          <div className="flex flex-col gap-0.5 overflow-y-auto px-2.5 pt-1 pb-3.5">{children}</div>
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

const SHEET_BUTTON_CLASS = cn(SHEET_ROW_CLASS, "h-auto justify-start font-normal whitespace-normal");

interface SheetRowProps {
  icon?: ReactNode;
  title: string;
  hint?: string;
  current?: boolean;
  onClick: () => void;
}

/** One row of a mock sheet: icon, title and hint, with a check on the current choice. */
export function SheetRow({ icon, title, hint, current, onClick }: SheetRowProps) {
  return (
    <Button
      variant="ghost"
      onClick={onClick}
      aria-current={current ? "true" : undefined}
      className={cn(
        SHEET_BUTTON_CLASS,
        icon ? "grid-cols-[28px_minmax(0,1fr)_20px]" : "grid-cols-[minmax(0,1fr)_20px] pl-3",
        "aria-[current=true]:bg-raised"
      )}
    >
      {icon && <span className="grid justify-items-center text-ink-2 [&_svg]:size-5">{icon}</span>}
      <span className="min-w-0">
        <span className="block font-medium text-ink">{title}</span>
        {hint && <span className="block truncate text-caption text-muted-foreground">{hint}</span>}
      </span>
      {current ? <Check className="size-4 text-ink" aria-hidden="true" /> : <span />}
    </Button>
  );
}
