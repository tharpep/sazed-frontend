import { useNavStore, useSub } from "@/store/navStore";

import { HomelabList } from "./HomelabList";
import { MachinePage } from "./machine/MachinePage";

export function HomelabPage() {
  const view = useSub("system:homelab");
  const show = (next: "map" | "list") => useNavStore.getState().setSub("system:homelab", next);
  return view === "list" ? <HomelabList onMap={() => show("map")} /> : <MachinePage onList={() => show("list")} />;
}
