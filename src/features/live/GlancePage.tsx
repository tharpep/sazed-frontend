import { HubErrorBoundary } from "@/components/shell/HubErrorBoundary";
import { itemLink, pageLink } from "@/nav/deepLinks";

import { LivePanel } from "./LivePanel";
import { LiveNavContext, type LiveNav } from "./liveNav";

const inNewTab = (link: string | null) => link && window.open(link, "_blank");

const toConsole: LiveNav = {
  openItem: (ref) => void inNewTab(itemLink(ref)),
  openCard: (id) => void inNewTab(itemLink({ kind: "backlog", id })),
  go: (hub, view) => void inNewTab(pageLink(hub, view)),
};

export function GlancePage() {
  return (
    <LiveNavContext.Provider value={toConsole}>
      <div className="h-dvh bg-bg text-ink">
        <HubErrorBoundary>
          <LivePanel />
        </HubErrorBoundary>
      </div>
    </LiveNavContext.Provider>
  );
}
