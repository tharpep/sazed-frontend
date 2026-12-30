import type { ProjectMap } from "@/api/projectMap";
import type { Wait } from "@/api/projects";

import { openLineCard } from "../list/openLineCard";
import type { Target } from "./usePanelTrail";

export const canOpen = (wait: Wait, data: ProjectMap) => !!wait.card_id || data.road.steps.some((s) => s.id === wait.step);

export function openWait(wait: Wait, onStep: (target: Target) => void) {
  if (wait.card_id) openLineCard(wait.card_id);
  else if (wait.step) onStep({ kind: "step", id: wait.step });
}
