import type { ComponentType } from "react";

import { ActivityPage } from "@/features/activity/ActivityPage";
import { AppsPage } from "@/features/apps/AppsPage";
import { AutomationsPage } from "@/features/automations/AutomationsPage";
import { BacklogPage } from "@/features/backlog/BacklogPage";
import { MessageList } from "@/features/chat/MessageList";
import { BuzzesPage } from "@/features/buzzes/BuzzesPage";
import { ClaudeUsagePage } from "@/features/claude-usage/ClaudeUsagePage";
import { FinancePage } from "@/features/finance/FinancePage";
import { IntegrationsPage } from "@/features/gateway/IntegrationsPage";
import { HomePage } from "@/features/home/HomePage";
import { HomelabPage } from "@/features/homelab/HomelabPage";
import { JournalPage } from "@/features/journal/JournalPage";
import { KnowledgePage } from "@/features/kb/KnowledgePage";
import { NowPage } from "@/features/live/now/NowPage";
import { ListsPage } from "@/features/lists/ListsPage";
import { NotesPage } from "@/features/notes/NotesPage";
import { PlansPage } from "@/features/plans/PlansPage";
import { RunsPage } from "@/features/plans/RunsPage";
import { ProfilesPage } from "@/features/profiles/ProfilesPage";
import { ProjectsPage } from "@/features/projects/ProjectsPage";
import { ReturnsPage } from "@/features/returns/ReturnsPage";
import { UsePage } from "@/features/use/UsePage";
import { HUB_VIEWS, type HubId, type ViewKey } from "./hubViews";

const COMPONENTS: Record<ViewKey, ComponentType> = {
  "home:home": HomePage,
  "chat:list": MessageList,
  "chat:conversation": MessageList,
  "work:now": NowPage,
  "work:board": BacklogPage,
  "work:projects": ProjectsPage,
  "work:plans": PlansPage,
  "agents:runs": RunsPage,
  "agents:automations": AutomationsPage,
  "agents:profiles": ProfilesPage,
  "agents:mcp": ProfilesPage,
  "system:homelab": HomelabPage,
  "system:activity": ActivityPage,
  "system:buzzes": BuzzesPage,
  "system:usage": ClaudeUsagePage,
  "system:integrations": IntegrationsPage,
  "system:counts": UsePage,
  "library:notes": NotesPage,
  "library:lists": ListsPage,
  "library:returns": ReturnsPage,
  "library:knowledge": KnowledgePage,
  "library:journal": JournalPage,
  "apps:finance": FinancePage,
  "apps:apps": AppsPage,
};

export const HUBS = HUB_VIEWS.map((hub) => ({
  id: hub.id as HubId,
  label: hub.label,
  views: hub.views.map((view) => ({
    id: view.id,
    label: view.label,
    component: COMPONENTS[`${hub.id}:${view.id}` as ViewKey],
  })),
}));

export function viewDef(hub: HubId, view: string) {
  const views = HUBS.find((h) => h.id === hub)!.views;
  return views.find((v) => v.id === view) ?? views[0];
}
