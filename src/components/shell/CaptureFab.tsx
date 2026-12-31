import { useContext } from "react";
import { Plus } from "lucide-react";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { CaptureContext } from "./captureContext";

const COVERED =
  "in-data-[keyboard=up]:hidden [html:has([role=dialog])_&]:hidden [html:has([data-slot=reader])_&]:hidden [html:has([data-slot=journal-editor])_&]:hidden";

export function CaptureFab() {
  const onCapture = useContext(CaptureContext);
  if (!onCapture) return null;
  return (
    <Button
      aria-label="Capture"
      onClick={onCapture}
      className={cn(
        "absolute right-4 bottom-[calc(var(--view-strip-space,0px)+16px)] z-(--z-bar) size-14 rounded-full p-0 shadow-floating [&_svg:not([class*='size-'])]:size-6",
        COVERED
      )}
    >
      <Plus aria-hidden="true" />
    </Button>
  );
}
