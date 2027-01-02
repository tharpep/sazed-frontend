import { getAutomation } from "@/api/automations";
import { getBacklogItem } from "@/api/backlog";
import { getDispatchPlan } from "@/api/dispatch";
import { fetchService } from "@/api/homelab";
import { getJob } from "@/api/jobs";
import { getLists } from "@/api/lists";
import { requestNote } from "@/features/notes/noteRequest";
import { useNavStore } from "@/store/navStore";
import type { OpenKind } from "./deepLinks";

const EXISTS: Record<OpenKind, (id: string) => Promise<unknown>> = {
  backlog: getBacklogItem,
  job: (id) => getJob(id, false),
  automation: (id) => getAutomation(encodeURIComponent(id)),
  dispatch: getDispatchPlan,
  service: fetchService,
  list: async (id) => {
    if (!(await getLists()).lists.some((l) => l.id === id)) throw new Error("No such list");
  },
};

/** Opens a phone notice's item once its GET confirms it exists, the same way a tap opens it. The
 * console has already landed on Home, so Back returns there; an unknown id stays on Home. */
export async function followOpenLink(link: { kind: OpenKind; id: string }, stillWanted = () => true): Promise<boolean> {
  try {
    await EXISTS[link.kind](link.id);
  } catch {
    return false;
  }
  if (stillWanted()) useNavStore.getState().openItem(link);
  return true;
}

/** Opens a linked note a moment after the console has landed on Home, so Back returns there. */
export function followNoteLink(path: string) {
  queueMicrotask(() => requestNote(path));
}
