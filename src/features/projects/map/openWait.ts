import type { Wait } from "@/api/projects";

import { openLineCard } from "../list/openLineCard";
import type { Target } from "./usePanelTrail";

export function openWait(wait: Wait, onStep: (target: Target) => void) {
  if (wait.card_id) openLineCard(wait.card_id);
  else if (wait.step) onStep({ kind: "step", id: wait.step });
}
