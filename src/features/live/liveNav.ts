import { createContext, useContext } from "react";

import type { HubId } from "@/nav/hubViews";
import { useNavStore, type ItemRef } from "@/store/navStore";

export function cardRef(id: string): ItemRef {
  return id.startsWith("job:") ? { kind: "job", id: id.slice("job:".length) } : { kind: "backlog", id: id.replace(/^item:/, "") };
}

export interface LiveNav {
  openItem: (ref: ItemRef) => void;
  go: (hub: HubId, view: string) => void;
}

const inConsole: LiveNav = {
  openItem: (ref) => useNavStore.getState().openItem(ref),
  go: (hub, view) => useNavStore.getState().go(hub, view),
};

export const LiveNavContext = createContext<LiveNav>(inConsole);

export const useLiveNav = () => useContext(LiveNavContext);
