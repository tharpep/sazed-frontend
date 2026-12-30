import type { LiveNeed } from "@/api/live";
import { getProjectMap } from "@/api/projectMap";
import { screenOf, useNavStore } from "@/store/navStore";

import { cardRef } from "../liveNav";

async function openStep(slug: string, need: LiveNeed) {
  useNavStore.getState().openItem({ kind: "project", id: slug });
  const screen = screenOf(useNavStore.getState());
  const map = await getProjectMap(slug).catch(() => null);
  const step = map?.waits?.find((w) => w.kind === "say" && w.title === need.source && w.text === need.title)?.step;
  const nav = useNavStore.getState();
  if (step && screenOf(nav) === screen && nav.panel?.on !== screen) nav.setPanel([`step:${step}`]);
}

export function openNeed(need: LiveNeed) {
  const nav = useNavStore.getState();
  const { card_id: card, id } = need.ref;
  if (card) nav.openSheet(cardRef(card));
  else if (need.act === "say" && need.project) void openStep(need.project, need);
  else if (need.kind === "dispatch" && id) nav.openItem({ kind: "dispatch", id });
  else if (need.kind === "held") nav.go("home", "home");
  else nav.go("chat", "conversation");
}
