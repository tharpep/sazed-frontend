import { useEffect, useRef, useState, type ComponentProps } from "react";

import type { ProjectCard } from "@/api/projects";
import { buttonVariants } from "@/components/ui/button";
import type { DetailPanel } from "@/components/shell/DetailPanel";
import { useNavStore } from "@/store/navStore";

import { MergeBody } from "./MergeBody";
import { MergeFooter } from "./MergeFooter";
import { readMerge, useMergeFlow } from "./useMerging";
import { whereWords } from "./words";

interface Args {
  itemId: string | null;
  card: Pick<ProjectCard, "merges" | "title" | "pr" | "result"> | null;
  swap: (itemId: string) => void;
  onClose: () => void;
  onChanged: () => void;
}

function seeList() {
  const nav = useNavStore.getState();
  nav.closeSheet();
  if (nav.hub !== "work" || nav.view.work !== "now") nav.go("work", "now");
  useNavStore.getState().setPanel(["waits:merge"]);
}

export function useMergeSheet({ itemId, card, swap, onClose, onChanged }: Args): ComponentProps<typeof DetailPanel> | null {
  const [latched, setLatched] = useState<string | null>(null);
  const sent = useRef<string | null>(null);
  if (itemId && card?.merges && latched !== itemId) setLatched(itemId);
  const merges = itemId !== null && (card?.merges === true || latched === itemId || sent.current === itemId);
  const id = merges ? `item:${itemId}` : null;
  const onScreen = useRef(id);
  onScreen.current = id;
  const pressed = useRef<HTMLElement | null>(null);
  if (!id) pressed.current = null;

  const [held, setHeld] = useState(id);
  if (id && id !== held) setHeld(id);
  if (!id && itemId && held) setHeld(null);

  const flow = useMergeFlow(id);
  const last = useRef(flow);
  if (id) last.current = flow;
  const shown = id ? flow : last.current;
  const view = shown.view;
  const told = useRef(card?.result);
  if (id) told.current = card?.result;
  const quietUntil = useRef(0);

  const state = view?.state;
  const seen = useRef<{ id: string | null; state?: string }>({ id: null });
  useEffect(() => {
    const before = seen.current;
    if (before.id === id && before.state && before.state !== "merged" && state === "merged") onChanged();
    seen.current = { id, state };
  }, [id, state, onChanged]);

  if (!held || (!id && itemId)) return null;

  const openCard = (cardId: string) => {
    const next = cardId.replace(/^item:/, "");
    sent.current = next;
    swap(next);
  };
  const github = !view && shown.failed && card?.pr?.url;

  return {
    open: id !== null,
    title: view?.title ?? card?.title ?? "Loading…",
    description: view && <span className="[overflow-wrap:anywhere]">{whereWords(view, Date.now())}</span>,
    itemKey: `${held}:${view?.head_sha ?? ""}`,
    onClose,
    footer: view ? (
      <MergeFooter
        flow={shown}
        cardId={held}
        quietUntil={quietUntil}
        pressed={pressed}
        stillOn={(cardId) => onScreen.current === cardId}
        onOpen={openCard}
        onSeeList={seeList}
      />
    ) : github ? (
      <a href={github} target="_blank" rel="noreferrer" className={buttonVariants({ variant: "outline", className: "h-11 w-full desk:h-9" })}>
        On GitHub
      </a>
    ) : undefined,
    children: <MergeBody flow={shown} result={told.current} onRetry={() => void readMerge(held)} />,
  };
}
