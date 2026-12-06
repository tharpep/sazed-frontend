import { openMainConversation } from "@/features/chat/openSession";
import type { NavTarget } from "@/nav/hubViews";
import { useChatStore } from "@/store/chatStore";
import { useNavStore } from "@/store/navStore";

export function goTo(target: NavTarget) {
  useNavStore.getState().go(target.hub, target.view);
}

export function openSystem(view: "homelab" | "activity") {
  if (view === "homelab") useNavStore.getState().setSub("system:homelab", "list");
  useNavStore.getState().go("system", view);
}

export function openProject(slug: string) {
  useNavStore.getState().openItem({ kind: "project", id: slug });
}

export function openBacklogItem(id: string) {
  useNavStore.getState().openItem({ kind: "backlog", id });
}

export function openDispatch(plan: string) {
  useNavStore.getState().openItem({ kind: "dispatch", id: plan });
}

export async function askFromHome(text: string) {
  await openMainConversation();
  return useChatStore.getState().send(text);
}
