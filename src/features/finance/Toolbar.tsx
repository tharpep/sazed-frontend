import { Eye, EyeOff, Plus } from "lucide-react";

import { Button } from "@/components/ui/button";
import { useMask } from "./Masked";
import { useOpenSheet } from "./openSheet";

export function Toolbar() {
  const { masked, toggle } = useMask();
  const openSheet = useOpenSheet();
  return (
    <div className="flex items-center gap-2">
      <div className="ml-auto flex items-center gap-1 md:gap-2">
        <Button
          variant="ghost"
          aria-label={masked ? "Show amounts" : "Hide amounts"}
          aria-pressed={!masked}
          onClick={toggle}
          className="size-11 text-meta md:h-8 md:w-auto md:border-line md:bg-surface md:text-ink"
        >
          {masked ? <EyeOff className="size-5 md:size-4" /> : <Eye className="size-5 md:size-4" />}
          <span className="hidden md:inline">{masked ? "Show amounts" : "Hide amounts"}</span>
        </Button>
        <Button
          variant="ghost"
          aria-label="Type a figure"
          onClick={() => openSheet({ kind: "manual" })}
          className="size-11 text-meta md:hidden"
        >
          <Plus className="size-5" />
        </Button>
        <Button
          variant="outline"
          className="hidden text-meta md:inline-flex"
          onClick={() => openSheet({ kind: "manual" })}
        >
          Type a figure
        </Button>
      </div>
    </div>
  );
}
