import { useCallback, useState } from "react";
import { useSearchParams } from "react-router-dom";

import { cn } from "@/lib/utils";

import { STATES, type State } from "./pc-window/data";
import { PcWindow } from "./pc-window/PcWindow";

export default function Mock() {
  const [search, setSearch] = useSearchParams();
  const state = STATES.find((s) => s === search.get("data")) ?? "empty";
  const from = STATES.find((s) => s === search.get("from")) ?? "routine";
  const [note, setNote] = useState("The handheld test should use the small model first.");
  const go = useCallback(
    (next: State) =>
      setSearch((prev) => {
        prev.set("from", prev.get("data") ?? "empty");
        prev.set("data", next);
        return prev;
      }),
    [setSearch]
  );
  const corner = state === "alert" || state === "kept";
  return (
    <div
      className={cn(
        "flex h-full min-h-0 overflow-hidden p-4",
        state === "game" ? "bg-[linear-gradient(160deg,oklch(0.24_0.03_250),oklch(0.16_0.02_300)_60%,oklch(0.28_0.05_50))]" : "bg-[linear-gradient(155deg,oklch(0.80_0.035_220),oklch(0.88_0.025_200)_50%,oklch(0.83_0.045_80))] dark:bg-[linear-gradient(155deg,oklch(0.30_0.03_240),oklch(0.22_0.02_260)_55%,oklch(0.30_0.03_60))]",
        corner ? "items-end justify-end" : "items-start justify-center",
        !corner && state !== "game" && "pt-[clamp(16px,14vh,140px)]"
      )}
    >
      <PcWindow key={state} state={state} from={from} note={note} setNote={setNote} go={go} />
    </div>
  );
}
